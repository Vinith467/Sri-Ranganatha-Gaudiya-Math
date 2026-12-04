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

/**
 * Queries official Google Places Autocomplete (restricted to India for fast local temple/landmark hits).
 */
export async function searchGooglePlaces(query, biasCenter = null) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const google = await loadGoogleMapsApi();
  if (!google.maps.places?.AutocompleteService) return [];

  const service = new google.maps.places.AutocompleteService();
  const request = {
    input: q,
    componentRestrictions: { country: 'in' },
  };

  if (
    biasCenter &&
    Number.isFinite(Number(biasCenter.lat)) &&
    Number.isFinite(Number(biasCenter.lng))
  ) {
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
 * Resolves a Google place_id into { lat, lng, shortName, label }.
 */
export async function getGooglePlaceCoordinates(placeId) {
  const google = await loadGoogleMapsApi();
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
 * Computes a road-snapped polyline between ordered waypoints using Google DirectionsService.
 */
export async function fetchGoogleRoadRoute(waypoints = []) {
  const valid = (waypoints || []).filter(
    (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
  );
  if (valid.length < 2) {
    return null;
  }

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

  const straightKm = computeTotalPathKm(valid);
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
      // Try next travelMode or fallback
    }
  }

  return null;
}
