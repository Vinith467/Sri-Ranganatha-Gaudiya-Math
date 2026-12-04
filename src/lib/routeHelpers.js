const TRACKER_ID_KEY = 'srgm_padayatra_tracker_id';
const TRACKER_NAME_KEY = 'srgm_padayatra_tracker_name';

export function haversineDistanceKm(a, b) {
  if (!a || !b) return 0;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return 0;

  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s1 =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(s1), Math.sqrt(1 - s1));
  return R * c;
}

export function computeTotalPathKm(points = []) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceKm(points[i - 1], points[i]);
  }
  return Math.round(total * 10) / 10;
}

export function downsamplePath(points = [], maxPoints = 450) {
  if (!Array.isArray(points) || points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const sampled = [];
  for (let i = 0; i < maxPoints - 1; i += 1) {
    sampled.push(points[Math.round(i * step)]);
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}

/**
 * Fetches road-snapped polyline between ordered waypoints via OSRM,
 * falling back cleanly to straight segments if offline or rate-limited.
 */
export async function fetchRoadRouteGeometry(waypoints = []) {
  const valid = (waypoints || []).filter(
    (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
  );
  if (valid.length < 2) {
    return {
      routePath: valid.map((w) => ({ lat: Number(w.lat), lng: Number(w.lng) })),
      distanceKm: 0,
      snapped: false,
    };
  }

  const straightKm = computeTotalPathKm(valid);
  const profile = straightKm <= 30 ? 'foot' : 'driving';
  const coordStr = valid.map((w) => `${Number(w.lng)},${Number(w.lat)}`).join(';');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const url = `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const route = json?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const mapped = coords.map(([lng, lat]) => ({
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
        }));
        return {
          routePath: downsamplePath(mapped, 450),
          distanceKm: Math.round(((route.distance || 0) / 1000) * 10) / 10,
          snapped: true,
        };
      }
    }
  } catch {
    // Fallback to straight segments below
  }

  const fallbackPath = valid.map((w) => ({
    lat: Number(Number(w.lat).toFixed(5)),
    lng: Number(Number(w.lng).toFixed(5)),
  }));
  return {
    routePath: fallbackPath,
    distanceKm: computeTotalPathKm(fallbackPath),
    snapped: false,
  };
}

export async function searchPlacesNominatim(queryText) {
  const q = String(queryText || '').trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=in&q=${encodeURIComponent(
    q
  )}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const list = await res.json();
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    placeId: String(item.place_id),
    label: item.display_name,
    shortName: String(item.display_name || '').split(',')[0].trim(),
    lat: Number(item.lat),
    lng: Number(item.lon),
  }));
}

/**
 * Computes progress percentage & remaining km along the configured route path.
 */
export function computeRouteProgress(lat, lng, routePath = [], waypoints = []) {
  const pts =
    Array.isArray(routePath) && routePath.length >= 2
      ? routePath
      : Array.isArray(waypoints)
        ? waypoints
        : [];
  if (pts.length < 2 || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return {
      progressPct: 0,
      coveredKm: 0,
      remainingKm: 0,
      totalKm: 0,
      nextStopName: '',
    };
  }

  const cumulativeKm = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cumulativeKm.push(cumulativeKm[i - 1] + haversineDistanceKm(pts[i - 1], pts[i]));
  }
  const totalKm = cumulativeKm[cumulativeKm.length - 1] || 0;
  if (totalKm <= 0) {
    return {
      progressPct: 0,
      coveredKm: 0,
      remainingKm: 0,
      totalKm: 0,
      nextStopName: '',
    };
  }

  const pos = { lat: Number(lat), lng: Number(lng) };
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    const d = haversineDistanceKm(pos, pts[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }

  const coveredKm = Math.round(cumulativeKm[bestIdx] * 10) / 10;
  const remainingKm = Math.max(0, Math.round((totalKm - coveredKm) * 10) / 10);
  const progressPct = Math.min(100, Math.max(0, Math.round((coveredKm / totalKm) * 100)));

  let nextStopName = '';
  if (Array.isArray(waypoints) && waypoints.length > 0) {
    let minStopDist = Infinity;
    for (let i = 0; i < waypoints.length; i += 1) {
      const wp = waypoints[i];
      const d = haversineDistanceKm(pos, wp);
      if (d < minStopDist) {
        minStopDist = d;
        nextStopName = wp.name || `Stop ${i + 1}`;
      }
    }
  }

  return {
    progressPct,
    coveredKm,
    remainingKm,
    totalKm: Math.round(totalKm * 10) / 10,
    nextStopName,
  };
}

export function formatTrackerAgo(updatedAtMs, lang = 'en') {
  if (!updatedAtMs) return lang === 'kn' ? 'ಈಗಷ್ಟೇ' : 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(updatedAtMs)) / 1000));
  if (diffSec < 30) return lang === 'kn' ? 'ಈಗಷ್ಟೇ ನೇರ' : 'Live now';
  if (diffSec < 60) return `${diffSec}s ${lang === 'kn' ? 'ಹಿಂದೆ' : 'ago'}`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ${lang === 'kn' ? 'ಹಿಂದೆ' : 'ago'}`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${lang === 'kn' ? 'ಹಿಂದೆ' : 'ago'}`;
}

export function getStoredTrackerIdentity() {
  try {
    let id = localStorage.getItem(TRACKER_ID_KEY);
    if (!id) {
      id = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(TRACKER_ID_KEY, id);
    }
    const name = localStorage.getItem(TRACKER_NAME_KEY) || '';
    return { trackerId: id, name };
  } catch {
    return {
      trackerId: `tr_${Date.now().toString(36)}`,
      name: '',
    };
  }
}

export function saveStoredTrackerName(name) {
  try {
    localStorage.setItem(TRACKER_NAME_KEY, String(name || '').trim());
  } catch {
    // Ignore storage error
  }
}
