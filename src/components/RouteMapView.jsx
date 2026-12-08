import React, { useState } from 'react';
import { isGoogleMapsConfigured } from '../lib/googleMaps';
import { FreeVectorRouteMap } from './FreeVectorRouteMap';
import { GoogleRouteMap } from './GoogleRouteMap';

/**
 * Uses free crisp OpenFreeMap vector maps by default (zero billing/API keys needed),
 * or switches automatically to Google Maps if VITE_GOOGLE_MAPS_API_KEY is configured.
 */
export function RouteMapView(props) {
  const [googleFailed, setGoogleFailed] = useState(false);

  if (isGoogleMapsConfigured() && !googleFailed) {
    return <GoogleRouteMap {...props} onLoadError={() => setGoogleFailed(true)} />;
  }

  return <FreeVectorRouteMap {...props} />;
}
