function parseCoordsOrUrl(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;

  // Check exact place pin (!3dLAT!4dLNG) FIRST — in Google Maps URLs, @lat,lng is only the camera viewport!
  const bangMatch = raw.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractPlaceNameFromGoogleUrl(raw) || 'Google Maps Place';
      return {
        placeId: `gmap_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  const pairMatch = raw.match(/(?:^|[?&](?:q|ll|query|destination)=)\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractPlaceNameFromGoogleUrl(raw) || 'Pinned Location';
      return {
        placeId: `coords_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  const atMatch = raw.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      const placeTitle = extractPlaceNameFromGoogleUrl(raw) || 'Google Maps Pin';
      return {
        placeId: `gmap_${lat}_${lng}`,
        shortName: placeTitle,
        label: `${placeTitle} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        lat,
        lng,
      };
    }
  }

  return null;
}

function extractPlaceNameFromGoogleUrl(urlText) {
  const match = String(urlText || '').match(/\/maps\/place\/([^/@?]+)/i);
  if (!match?.[1]) return '';
  try {
    return decodeURIComponent(match[1].replace(/\+/g, ' ')).split(',')[0].trim();
  } catch {
    return '';
  }
}

function buildSmartQueryVariants(rawQuery) {
  const cleanText = String(rawQuery || '')
    .replace(/\b(plot\s*no\.?|door\s*no\.?|no\.?|floor|flr|stage|phase|cross|main)\b[^,]*/gi, (m) =>
      /\b(stage|phase|cross|main)\b/i.test(m) ? m : ''
    )
    .replace(/\b\d+[A-Za-z]?\/\d+(?:\/\d+)?\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const parts = String(rawQuery || '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && !/^(plot\s*no|no\.?\s*\d|\d+[a-z]?\/|\d+(st|nd|rd|th)\s+floor)/i.test(p));

  const variants = [];
  const pushVar = (v) => {
    const val = String(v || '').replace(/\s+/g, ' ').replace(/^,+|,+$/g, '').trim();
    if (val.length >= 2 && !variants.includes(val)) variants.push(val);
  };

  pushVar(rawQuery);
  pushVar(cleanText);

  if (parts.length >= 2) {
    const cityTail = parts[parts.length - 1];
    // Try last 2-3 parts (e.g., "Peenya, Bengaluru" or "Peenya 1st Stage, Peenya, Bengaluru")
    if (parts.length >= 3) pushVar(`${parts[parts.length - 3]}, ${parts[parts.length - 2]}, ${cityTail}`);
    pushVar(`${parts[parts.length - 2]}, ${cityTail}`);
    // Try street/area parts paired with city
    for (let i = parts.length - 2; i >= 0; i -= 1) {
      pushVar(`${parts[i]}, ${cityTail}`);
    }
    pushVar(cityTail);
  }

  return variants.slice(0, 6);
}

async function queryPhoton(q, biasLat, biasLng) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    q
  )}&lat=${biasLat}&lon=${biasLng}&limit=8&lang=en`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const json = await res.json();
  const features = Array.isArray(json?.features) ? json.features : [];
  const out = [];
  for (const f of features) {
    const coords = f?.geometry?.coordinates;
    const p = f?.properties || {};
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (lat < 6 || lat > 38 || lng < 68 || lng > 98) continue;
    const shortName =
      p.name || p.street || p.suburb || p.locality || p.city || p.district || q;
    const labelParts = [
      p.name,
      p.street && p.street !== p.name ? p.street : '',
      p.suburb || p.locality,
      p.city || p.town || p.village || p.district,
      p.state,
    ].filter(Boolean);
    out.push({
      placeId: `ph_${p.osm_id || out.length}_${lat.toFixed(4)}`,
      shortName: String(shortName).trim(),
      label: labelParts.join(', ') || shortName,
      lat,
      lng,
    });
  }
  return out;
}

async function queryArcGis(q, biasLat, biasLng) {
  const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(
    q
  )}&countryCode=IND&location=${biasLng},${biasLat}&outFields=PlaceName,Place_addr,Type&maxLocations=6&f=json`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const json = await res.json();
  const candidates = Array.isArray(json?.candidates) ? json.candidates : [];
  return candidates
    .filter((c) => Number.isFinite(Number(c?.location?.y)) && Number.isFinite(Number(c?.location?.x)))
    .map((c, idx) => {
      const placeName = String(c.attributes?.PlaceName || '').trim();
      const addr = String(c.attributes?.Place_addr || c.address || '').trim();
      const shortName = placeName || addr.split(',')[0].trim() || q;
      const fullLabel = placeName && addr && !addr.startsWith(placeName) ? `${placeName}, ${addr}` : addr || shortName;
      return {
        placeId: `arc_${idx}_${Number(c.location.y).toFixed(4)}`,
        shortName,
        label: fullLabel,
        lat: Number(Number(c.location.y).toFixed(5)),
        lng: Number(Number(c.location.x).toFixed(5)),
      };
    });
}

async function queryNominatim(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=in&addressdetails=1&q=${encodeURIComponent(
    q
  )}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'SriRanganathaGaudiyaMuttApp/1.0 (https://www.srgmutt.com)',
    },
  });
  if (!res.ok) return [];
  const list = await res.json();
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    placeId: `nm_${item.place_id}`,
    shortName: String(item.display_name || '').split(',')[0].trim(),
    label: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
  }));
}

async function reverseArcGis(lat, lng) {
  const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=json`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const json = await res.json();
  const a = json?.address;
  if (!a) return null;
  const bestName =
    a.PlaceName ||
    a.Address ||
    a.ShortLabel ||
    a.Neighborhood ||
    a.District ||
    a.City ||
    '';
  const subParts = [bestName, a.District || a.Neighborhood, a.City || a.MetroArea]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i);
  if (!bestName) return null;
  return {
    shortName: String(bestName).trim(),
    label: subParts.join(', ') || String(a.Match_addr || bestName).trim(),
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

async function reverseNominatim(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'SriRanganathaGaudiyaMuttApp/1.0 (https://www.srgmutt.com)',
    },
  });
  if (!res.ok) return null;
  const json = await res.json();
  const a = json?.address || {};
  const bestName =
    json?.name ||
    a.amenity ||
    a.road ||
    a.suburb ||
    a.village ||
    a.town ||
    a.city ||
    String(json?.display_name || '').split(',')[0];
  if (!bestName) return null;
  return {
    shortName: String(bestName).trim(),
    label: json?.display_name || String(bestName).trim(),
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

export default async function handler(req, res) {
  const rawQuery = String(req.query?.q || '').trim();
  const isReverse = String(req.query?.reverse || '') === '1';
  const biasLat = Number.isFinite(Number(req.query?.lat)) ? Number(req.query.lat) : 13.25;
  const biasLng = Number.isFinite(Number(req.query?.lng)) ? Number(req.query.lng) : 78.35;

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');

  if (isReverse && Number.isFinite(Number(req.query?.lat)) && Number.isFinite(Number(req.query?.lng))) {
    const rLat = Number(req.query.lat);
    const rLng = Number(req.query.lng);
    try {
      const hit = (await reverseNominatim(rLat, rLng)) || (await reverseArcGis(rLat, rLng));
      res.status(200).json({ place: hit || null });
    } catch {
      res.status(200).json({ place: null });
    }
    return;
  }

  if (rawQuery.length < 2) {
    res.status(200).json({ results: [] });
    return;
  }

  // 1. Expand short Google Maps URLs (maps.app.goo.gl / goo.gl/maps) if pasted
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.|www\.google\.[^/]+\/maps)/i.test(rawQuery)) {
    const directParsed = parseCoordsOrUrl(rawQuery);
    if (directParsed) {
      res.status(200).json({ results: [directParsed] });
      return;
    }
    try {
      const expandRes = await fetch(rawQuery, {
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
      const expanded = parseCoordsOrUrl(expandRes.url);
      if (expanded) {
        res.status(200).json({ results: [expanded] });
        return;
      }
      const html = await expandRes.text();
      const htmlParsed = parseCoordsOrUrl(html);
      if (htmlParsed) {
        res.status(200).json({ results: [htmlParsed] });
        return;
      }
    } catch {
      // Continue to standard geocoding if link expansion fails
    }
  }

  const coordHit = parseCoordsOrUrl(rawQuery);
  if (coordHit) {
    res.status(200).json({ results: [coordHit] });
    return;
  }

  const variants = buildSmartQueryVariants(rawQuery);
  const collected = [];
  const seen = new Set();

  const addAll = (items) => {
    for (const item of items) {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
      const key = `${item.shortName.toLowerCase()}_${item.lat.toFixed(3)}_${item.lng.toFixed(3)}`;
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(item);
      }
    }
  };

  for (const variant of variants) {
    try {
      const [arcResults, phResults, nmResults] = await Promise.all([
        queryArcGis(variant, biasLat, biasLng).catch(() => []),
        queryPhoton(variant, biasLat, biasLng).catch(() => []),
        collected.length < 4 ? queryNominatim(variant).catch(() => []) : Promise.resolve([]),
      ]);
      addAll(arcResults);
      addAll(phResults);
      addAll(nmResults);
      if (collected.length >= 8) break;
    } catch {
      // Try next fallback variant
    }
  }

  // Sort results by proximity to the active route corridor / last stop so local matches appear first
  collected.sort((a, b) => {
    const dA = (a.lat - biasLat) ** 2 + (a.lng - biasLng) ** 2;
    const dB = (b.lat - biasLat) ** 2 + (b.lng - biasLng) ** 2;
    return dA - dB;
  });

  res.status(200).json({ results: collected.slice(0, 8) });
}
