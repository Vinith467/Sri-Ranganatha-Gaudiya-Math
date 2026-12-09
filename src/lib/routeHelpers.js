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

export const STOP_TYPE_META = {
  start: { label: 'Start', short: 'START' },
  checkpoint: { label: 'Checkpoint', short: 'STOP' },
  breakfast: { label: 'Breakfast Point', short: 'BFAST' },
  food: { label: 'Lunch Point', short: 'LUNCH' },
  stay: { label: 'Halting Point', short: 'HALT' },
  end: { label: 'End', short: 'END' },
};

export function getWaypointDay(wp) {
  const num = parseInt(wp?.dayNumber, 10);
  return Number.isFinite(num) && num >= 1 ? num : 1;
}

export function getRouteDayNumbers(waypoints = [], minDays = 1) {
  const maxWpDay = (waypoints || []).reduce(
    (max, wp) => Math.max(max, getWaypointDay(wp)),
    1
  );
  const count = Math.max(1, Number(minDays) || 1, maxWpDay);
  return Array.from({ length: count }, (_, idx) => idx + 1);
}

export function inferWaypointType(wp, index, total) {
  if (wp?.stopType && STOP_TYPE_META[wp.stopType]) return wp.stopType;
  if (index === 0) return 'start';
  if (total > 1 && index === total - 1) return 'end';
  return 'checkpoint';
}

function extractNameFromGmapsUrl(rawText) {
  const match = String(rawText || '').match(/\/maps\/place\/([^/@?]+)/i);
  if (!match?.[1]) return '';
  try {
    return decodeURIComponent(match[1].replace(/\+/g, ' ')).split(',')[0].trim();
  } catch {
    return '';
  }
}

export function parseCoordsOrMapsUrl(input) {
  const text = String(input || '').trim();
  if (!text) return null;

  // Match "!3dLAT!4dLNG" FIRST — that's the exact pinned place inside Google Maps URLs (@lat,lng is just camera view)
  const bangMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractNameFromGmapsUrl(text) || 'Google Maps Place';
      return {
        placeId: `coords_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  // Match plain "lat, lng" or "?q=lat,lng"
  const pairMatch = text.match(/(?:^|[?&](?:q|ll|query|destination)=)\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractNameFromGmapsUrl(text) || 'Pinned Location';
      return {
        placeId: `coords_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  // Match "@lat,lng" in Google Maps URLs as fallback when !3d!4d isn't present
  const atMatch = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractNameFromGmapsUrl(text) || 'Map Location';
      return {
        placeId: `coords_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  return null;
}

/**
 * Fast Rapido/Google-Maps style autocomplete:
 * Uses same-origin /api/place-search (bypasses Brave/browser CORS blockers, expands Google Maps
 * links, and progressively parses Indian addresses), with direct browser fallback for local dev.
 */
export async function searchPlacesAutocomplete(queryText, biasCoords = null) {
  const q = String(queryText || '').trim();
  if (q.length < 2) return [];

  const parsedCoord = parseCoordsOrMapsUrl(q);
  if (parsedCoord) return [parsedCoord];

  const biasLat = Number.isFinite(Number(biasCoords?.lat)) ? Number(biasCoords.lat) : 13.25;
  const biasLng = Number.isFinite(Number(biasCoords?.lng)) ? Number(biasCoords.lng) : 78.35;

  // 1. Prefer same-origin serverless geocoder (/api/place-search)
  try {
    const apiRes = await fetch(
      `/api/place-search?q=${encodeURIComponent(q)}&lat=${biasLat}&lng=${biasLng}`
    );
    const contentType = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && contentType.includes('application/json')) {
      const data = await apiRes.json();
      if (Array.isArray(data?.results) && data.results.length > 0) {
        return data.results;
      }
    }
  } catch {
    // Fallback to direct client geocoders below (e.g., during vite dev without Vercel functions)
  }

  const results = [];
  const seenKeys = new Set();

  const pushUnique = (item) => {
    const key = `${item.shortName.toLowerCase()}_${item.lat.toFixed(3)}_${item.lng.toFixed(3)}`;
    if (!seenKeys.has(key) && Number.isFinite(item.lat) && Number.isFinite(item.lng)) {
      seenKeys.add(key);
      results.push(item);
    }
  };

  // Build progressive sub-queries so long Indian addresses fall back to street/area
  const parts = q
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  const subQueries = [q];
  if (parts.length >= 2) {
    const cityTail = parts[parts.length - 1];
    subQueries.push(`${parts[parts.length - 2]}, ${cityTail}`);
    subQueries.push(cityTail);
  }

  for (const variant of subQueries) {
    try {
      const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(
        variant
      )}&countryCode=IND&location=${biasLng},${biasLat}&outFields=PlaceName,Place_addr&maxLocations=6&f=json`;
      const arcRes = await fetch(arcUrl, { headers: { Accept: 'application/json' } });
      if (arcRes.ok) {
        const arcJson = await arcRes.json();
        const cands = Array.isArray(arcJson?.candidates) ? arcJson.candidates : [];
        for (const c of cands) {
          const lat = Number(c?.location?.y);
          const lng = Number(c?.location?.x);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          const placeName = String(c.attributes?.PlaceName || '').trim();
          const addr = String(c.attributes?.Place_addr || c.address || '').trim();
          const shortName = placeName || addr.split(',')[0].trim() || variant;
          const label =
            placeName && addr && !addr.startsWith(placeName)
              ? `${placeName}, ${addr}`
              : addr || shortName;
          pushUnique({
            placeId: `arc_${results.length}_${lat.toFixed(4)}`,
            shortName,
            label,
            lat: Number(lat.toFixed(5)),
            lng: Number(lng.toFixed(5)),
          });
        }
      }
    } catch {
      // Continue
    }
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        variant
      )}&lat=${biasLat}&lon=${biasLng}&limit=8&lang=en`;
      const res = await fetch(photonUrl, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = await res.json();
        const features = Array.isArray(json?.features) ? json.features : [];
        for (const f of features) {
          const coords = f?.geometry?.coordinates;
          const p = f?.properties || {};
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const lng = Number(coords[0]);
          const lat = Number(coords[1]);
          if (lat < 6 || lat > 38 || lng < 68 || lng > 98) continue;

          const shortName =
            p.name || p.street || p.suburb || p.locality || p.city || p.district || variant;
          const labelParts = [
            p.name,
            p.street && p.street !== p.name ? p.street : '',
            p.suburb || p.locality,
            p.city || p.town || p.village || p.district,
            p.state,
          ].filter(Boolean);
          pushUnique({
            placeId: `ph_${p.osm_id || results.length}_${lat.toFixed(4)}`,
            shortName: String(shortName).trim(),
            label: labelParts.join(', ') || shortName,
            lat,
            lng,
          });
        }
      }
    } catch {
      // Continue
    }
    if (results.length >= 5) break;
  }

  if (results.length < 3) {
    for (const variant of subQueries) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=in&q=${encodeURIComponent(
          variant
        )}`;
        const res = await fetch(nomUrl, { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list)) {
            for (const item of list) {
              pushUnique({
                placeId: `nm_${item.place_id}`,
                shortName: String(item.display_name || '').split(',')[0].trim(),
                label: item.display_name,
                lat: Number(item.lat),
                lng: Number(item.lon),
              });
            }
          }
        }
      } catch {
        // Continue
      }
      if (results.length >= 4) break;
    }
  }

  return results.slice(0, 8);
}

/**
 * Resolves coordinates { lat, lng } to the real nearest place/road name
 * when an admin drops or moves a pin on the map.
 */
export async function reverseGeocodeCoords(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;

  try {
    const apiRes = await fetch(`/api/place-search?reverse=1&lat=${numLat}&lng=${numLng}`);
    const ct = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && ct.includes('application/json')) {
      const data = await apiRes.json();
      if (data?.place?.shortName) return data.place;
    }
  } catch {
    // Fallback to direct client reverse lookup
  }

  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${numLng},${numLat}&f=json`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const json = await res.json();
      const a = json?.address;
      const shortName =
        a?.PlaceName || a?.Address || a?.ShortLabel || a?.Neighborhood || a?.District || a?.City;
      if (shortName) {
        return {
          shortName: String(shortName).trim(),
          label: a?.Match_addr || String(shortName).trim(),
          lat: Number(numLat.toFixed(5)),
          lng: Number(numLng.toFixed(5)),
        };
      }
    }
  } catch {
    // Ignore
  }

  return null;
}

/**
 * Computes progress percentage & remaining km along the configured route path
 * using closest-point-on-segment projection for accurate distance along highways/paths.
 */
export function computeRouteProgress(lat, lng, routePath = [], waypoints = []) {
  const rawPts =
    Array.isArray(routePath) && routePath.length >= 2
      ? routePath
      : Array.isArray(waypoints)
        ? waypoints
        : [];
  const pts = rawPts.filter(
    (p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng))
  );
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

  const posLat = Number(lat);
  const posLng = Number(lng);
  const pos = { lat: posLat, lng: posLng };
  const cosLat = Math.cos((posLat * Math.PI) / 180) || 1;

  let bestSegKm = 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < pts.length - 1; i += 1) {
    const aLat = Number(pts[i].lat);
    const aLng = Number(pts[i].lng);
    const bLat = Number(pts[i + 1].lat);
    const bLng = Number(pts[i + 1].lng);

    const dx = (bLng - aLng) * cosLat;
    const dy = bLat - aLat;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      const px = (posLng - aLng) * cosLat;
      const py = posLat - aLat;
      t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
    }

    const projLat = aLat + t * (bLat - aLat);
    const projLng = aLng + t * (bLng - aLng);
    const ex = (posLng - projLng) * cosLat;
    const ey = posLat - projLat;
    const distSq = ex * ex + ey * ey;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      const segLenKm = cumulativeKm[i + 1] - cumulativeKm[i];
      bestSegKm = cumulativeKm[i] + t * segLenKm;
    }
  }

  const coveredKm = Math.round(bestSegKm * 10) / 10;
  const remainingKm = Math.max(0, Math.round((totalKm - coveredKm) * 10) / 10);
  const distToEndKm = haversineDistanceKm(pos, pts[pts.length - 1]);
  const rawPct = Math.round((coveredKm / totalKm) * 100);
  const reachedDestination = remainingKm <= 0.35 && distToEndKm <= 0.35;
  const progressPct = reachedDestination ? 100 : Math.min(99, Math.max(0, rawPct));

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

/**
 * Recomputes live progress & nearest stop for every walker against the latest route,
 * so extending or editing the route updates all walker percentages immediately.
 */
export function enrichTrackersWithProgress(trackers = [], routePath = [], waypoints = []) {
  const hasRoute =
    (Array.isArray(routePath) && routePath.length >= 2) ||
    (Array.isArray(waypoints) && waypoints.length >= 2);
  if (!hasRoute) return trackers;

  return (trackers || []).map((tr) => {
    if (!Number.isFinite(Number(tr?.lat)) || !Number.isFinite(Number(tr?.lng))) return tr;
    const live = computeRouteProgress(tr.lat, tr.lng, routePath, waypoints);
    return {
      ...tr,
      progressPct: live.progressPct,
      coveredKm: live.coveredKm,
      remainingKm: live.remainingKm,
      totalKm: live.totalKm,
      nextStopName: live.nextStopName || tr.nextStopName || '',
    };
  });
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
