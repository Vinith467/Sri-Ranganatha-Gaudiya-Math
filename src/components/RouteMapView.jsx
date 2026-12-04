import React, { useState } from 'react';
import { isGoogleMapsConfigured } from '../lib/googleMaps';
import { GoogleRouteMap } from './GoogleRouteMap';
import { LeafletRouteMap } from './LeafletRouteMap';

/**
 * Uses genuine Google Maps when VITE_GOOGLE_MAPS_API_KEY is configured,
 * and falls back seamlessly to Leaflet + Esri if the key is missing or fails.
 */
export function RouteMapView(props) {
  const [googleFailed, setGoogleFailed] = useState(false);

  if (isGoogleMapsConfigured() && !googleFailed) {
    return <GoogleRouteMap {...props} onLoadError={() => setGoogleFailed(true)} />;
  }

  return <LeafletRouteMap {...props} />;
}
