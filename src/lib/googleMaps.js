import { computeTotalPathKm, downsamplePath } from './routeHelpers';

const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

let loaderPromise = null;
let googleAuthFailed = false;

export function isGoogleMapsConfigured() {
  return Boolean(GOOGLE_MAPS_KEY) && !googleAuthFailed;
}

export function loadGoogleMapsApi() {
  if (!GOOGLE_MAPS_KEY || googleAuthFailed) {
    return Promise.reject(new Error('Google Maps API key not configured.'));
  }

  if (typeof window !== 'undefined' && window.google?.maps?.Map) {
    return Promise.resolve(window.google);
  }

  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      googleAuthFailed = true;
      loaderPromise = null;
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
      reject(new Error('Google Maps API key rejected (check billing / API restrictions).'));
    };

    const existing = document.querySelector('script[data-srgm-google-maps="1"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps?.Map) resolve(window.google);
        else reject(new Error('Google Maps failed to initialize.'));
      });
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load.')));
      return;
    }

    const script = document.createElement('script');
    script.dataset.srgmGoogleMaps = '1';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_KEY
    )}&libraries=places&v=weekly`;
    script.onload = () => {
      setTimeout(() => {
        if (googleAuthFailed || !window.google?.maps?.Map) {
          loaderPromise = null;
          reject(new Error('Google Maps failed to initialize.'));
        } else {
          resolve(window.google);
        }
      }, 60);
    };
    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Network error loading Google Maps.'));
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}

function decodeEncodedPolyline(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({
      lat: Number((lat * 1e-5).toFixed(5)),
      lng: Number((lng * 1e-5).toFixed(5)),
    });
  }
  return points;
}

/**
 * Queries Places API (New) AutocompleteSuggestion first, falling back to legacy AutocompleteService.
 */
export async function searchGooglePlaces(query, biasCenter = null) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const google = await loadGoogleMapsApi();
  const hasBias =
    biasCenter &&
    Number.isFinite(Number(biasCenter.lat)) &&
    Number.isFinite(Number(biasCenter.lng));

  // Prefer Places API (New) AutocompleteSuggestion (required for 2025/2026+ projects)
  if (google.maps.places?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
    try {
      const request = {
        input: q,
        includedRegionCodes: ['in'],
      };
      if (hasBias) {
        request.locationBias = {
          center: { lat: Number(biasCenter.lat), lng: Number(biasCenter.lng) },
          radius: 80000,
        };
      }
      const { suggestions } =
        await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);

      if (Array.isArray(suggestions) && suggestions.length > 0) {
        return suggestions
          .filter((s) => s.placePrediction)
          .slice(0, 6)
          .map((s) => {
            const pred = s.placePrediction;
            const fullText = pred.text?.text || '';
            const mainText = pred.mainText?.text || fullText.split(',')[0];
            return {
              placeId: pred.placeId,
              shortName: mainText,
              label: fullText,
              needsDetails: true,
              placePrediction: pred,
            };
          });
      }
    } catch {
      // Fallback below
    }
  }

  // Fallback for projects with legacy Places API enabled
  if (!google.maps.places?.AutocompleteService) return [];

  const service = new google.maps.places.AutocompleteService();
  const request = {
    input: q,
    componentRestrictions: { country: 'in' },
  };
  if (hasBias) {
    request.locationBias = new google.maps.Circle({
      center: { lat: Number(biasCenter.lat), lng: Number(biasCenter.lng) },
      radius: 80000,
    });
  }

  return new Promise((resolve) => {
    service.getPlacePredictions(request, (predictions, status) => {
      if (status !== google.maps.places.PlacesServiceStatus.OK || !Array.isArray(predictions)) {
        resolve([]);
        return;
      }
      resolve(
        predictions.slice(0, 6).map((p) => ({
          placeId: p.place_id,
          shortName: p.structured_formatting?.main_text || p.description.split(',')[0],
          label: p.description,
          needsDetails: true,
        }))
      );
    });
  });
}

/**
 * Resolves a selected place suggestion into { lat, lng, shortName, label }.
 */
export async function getGooglePlaceCoordinates(placeOrId) {
  const google = await loadGoogleMapsApi();

  if (typeof placeOrId === 'object' && placeOrId?.placePrediction?.toPlace) {
    const placeObj = placeOrId.placePrediction.toPlace();
    await placeObj.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
    if (placeObj.location) {
      return {
        shortName:
          placeObj.displayName ||
          placeOrId.shortName ||
          placeObj.formattedAddress?.split(',')[0] ||
          'Place',
        label: placeObj.formattedAddress || placeOrId.label || '',
        lat: Number(placeObj.location.lat().toFixed(5)),
        lng: Number(placeObj.location.lng().toFixed(5)),
      };
    }
  }

  const placeId = typeof placeOrId === 'string' ? placeOrId : placeOrId?.placeId;
  const container = document.createElement('div');
  const service = new google.maps.places.PlacesService(container);

  return new Promise((resolve, reject) => {
    service.getDetails(
      {
        placeId,
        fields: ['name', 'formatted_address', 'geometry.location'],
      },
      (place, status) => {
        if (
          status === google.maps.places.PlacesServiceStatus.OK &&
          place?.geometry?.location
        ) {
          resolve({
            shortName: place.name || place.formatted_address?.split(',')[0] || 'Place',
            label: place.formatted_address || place.name || '',
            lat: Number(place.geometry.location.lat().toFixed(5)),
            lng: Number(place.geometry.location.lng().toFixed(5)),
          });
        } else {
          reject(new Error('Could not resolve selected Google Place coordinates.'));
        }
      }
    );
  });
}

/**
 * Computes road-snapped polyline using Google Routes API v2, falling back to DirectionsService.
 */
export async function fetchGoogleRoadRoute(waypoints = []) {
  const valid = (waypoints || []).filter(
    (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
  );
  if (valid.length < 2) return null;

  const straightKm = computeTotalPathKm(valid);

  // 1) Try modern Routes API v2 (standard on 2025/2026+ Google Cloud projects)
  if (GOOGLE_MAPS_KEY) {
    const routeModes = straightKm <= 25 ? ['WALK', 'DRIVE'] : ['DRIVE', 'WALK'];
    const intermediates = valid.slice(1, -1).map((w) => ({
      location: { latLng: { latitude: Number(w.lat), longitude: Number(w.lng) } },
    }));

    for (const travelMode of routeModes) {
      try {
        const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': GOOGLE_MAPS_KEY,
            'X-Goog-FieldMask': 'routes.distanceMeters,routes.polyline.encodedPolyline',
          },
          body: JSON.stringify({
            origin: {
              location: { latLng: { latitude: Number(valid[0].lat), longitude: Number(valid[0].lng) } },
            },
            destination: {
              location: {
                latLng: {
                  latitude: Number(valid[valid.length - 1].lat),
                  longitude: Number(valid[valid.length - 1].lng),
                },
              },
            },
            intermediates,
            travelMode,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const route = data?.routes?.[0];
          const encoded = route?.polyline?.encodedPolyline;
          if (encoded) {
            const decoded = decodeEncodedPolyline(encoded);
            if (decoded.length >= 2) {
              return {
                routePath: downsamplePath(decoded, 450),
                distanceKm: Math.round(((route.distanceMeters || 0) / 1000) * 10) / 10,
                snapped: true,
              };
            }
          }
        }
      } catch {
        // Fallback below
      }
    }
  }

  // 2) Fallback for older projects with legacy DirectionsService enabled
  try {
    const google = await loadGoogleMapsApi();
    const directionsService = new google.maps.DirectionsService();
    const origin = { lat: Number(valid[0].lat), lng: Number(valid[0].lng) };
    const destination = {
      lat: Number(valid[valid.length - 1].lat),
      lng: Number(valid[valid.length - 1].lng),
    };
    const middle = valid.slice(1, 24).map((w) => ({
      location: { lat: Number(w.lat), lng: Number(w.lng) },
      stopover: true,
    }));

    const modes =
      straightKm <= 25
        ? [google.maps.TravelMode.WALKING, google.maps.TravelMode.DRIVING]
        : [google.maps.TravelMode.DRIVING, google.maps.TravelMode.WALKING];

    for (const travelMode of modes) {
      try {
        const result = await new Promise((resolve, reject) => {
          directionsService.route(
            {
              origin,
              destination,
              waypoints: middle,
              travelMode,
              optimizeWaypoints: false,
            },
            (res, status) => {
              if (status === google.maps.DirectionsStatus.OK && res?.routes?.[0]) {
                resolve(res);
              } else {
                reject(new Error(status));
              }
            }
          );
        });

        const route = result.routes[0];
        const overview = (route.overview_path || []).map((pt) => ({
          lat: Number(pt.lat().toFixed(5)),
          lng: Number(pt.lng().toFixed(5)),
        }));
        const totalMeters = (route.legs || []).reduce(
          (sum, leg) => sum + (leg.distance?.value || 0),
          0
        );
        if (overview.length >= 2) {
          return {
            routePath: downsamplePath(overview, 450),
            distanceKm: Math.round((totalMeters / 1000) * 10) / 10,
            snapped: true,
          };
        }
      } catch {
        // Try next travelMode
      }
    }
  } catch {
    // Caller falls back cleanly to OSRM
  }

  return null;
}
