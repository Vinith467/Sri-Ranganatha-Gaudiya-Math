import React, { useEffect, useRef, useState } from 'react';
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  buildHumanMarkerHtml,
  buildWalkerPopupHtml,
  buildWaypointMarkerHtml,
  buildWaypointPopupHtml,
} from '../lib/mapMarkerHtml';
import { inferWaypointType } from '../lib/routeHelpers';

const STREET_STYLE = {
  version: 8,
  sources: {
    'osm-fr': {
      type: 'raster',
      tiles: [
        'https://a.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
        'https://b.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
        'https://c.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors &copy; OSM France',
    },
  },
  layers: [{ id: 'osm-fr-layer', type: 'raster', source: 'osm-fr' }],
};

const SATELLITE_STYLE = {
  version: 8,
  sources: {
    'esri-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: 'Tiles &copy; Esri',
    },
    'esri-transport': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
    'esri-places': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
    },
  },
  layers: [
    { id: 'esri-imagery-layer', type: 'raster', source: 'esri-imagery' },
    { id: 'esri-transport-layer', type: 'raster', source: 'esri-transport' },
    { id: 'esri-places-layer', type: 'raster', source: 'esri-places' },
  ],
};

function syncRouteLineLayers(map, routePath, waypoints) {
  if (!map) return false;
  try {
    if (!map.getStyle()) return false;
  } catch {
    return false;
  }

  const sourcePath =
    Array.isArray(routePath) && routePath.length >= 2
      ? routePath
      : Array.isArray(waypoints) && waypoints.length >= 2
        ? waypoints
        : [];

  const coords = sourcePath
    .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
    .map((p) => [Number(p.lng), Number(p.lat)]);

  const geojsonData = {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: coords.length >= 2 ? coords : [],
    },
  };

  try {
    const sourceId = 'padayatra-route-src';
    const existingSource = map.getSource(sourceId);

    if (existingSource) {
      existingSource.setData(geojsonData);
    } else {
      map.addSource(sourceId, {
        type: 'geojson',
        data: geojsonData,
      });
    }

    if (!map.getLayer('padayatra-route-aura')) {
      map.addLayer({
        id: 'padayatra-route-aura',
        type: 'line',
        source: sourceId,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#fef3c7',
          'line-width': 9,
          'line-opacity': 0.85,
        },
      });
    }

    if (!map.getLayer('padayatra-route-line')) {
      map.addLayer({
        id: 'padayatra-route-line',
        type: 'line',
        source: sourceId,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#8b1e24',
          'line-width': 5,
          'line-opacity': 0.96,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

function animateMarkerTo(marker, targetLng, targetLat, durationMs = 850) {
  const current = marker.getLngLat();
  const startLng = current?.lng;
  const startLat = current?.lat;
  if (
    !Number.isFinite(startLng) ||
    !Number.isFinite(startLat) ||
    (Math.abs(startLng - targetLng) < 1e-7 && Math.abs(startLat - targetLat) < 1e-7)
  ) {
    marker.setLngLat([targetLng, targetLat]);
    return;
  }

  if (marker.__animRaf) {
    cancelAnimationFrame(marker.__animRaf);
  }

  const startTime = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    marker.setLngLat([
      startLng + (targetLng - startLng) * eased,
      startLat + (targetLat - startLat) * eased,
    ]);
    if (t < 1) {
      marker.__animRaf = requestAnimationFrame(step);
    } else {
      marker.__animRaf = null;
    }
  };
  marker.__animRaf = requestAnimationFrame(step);
}

export function FreeVectorRouteMap({
  waypoints = [],
  routePath = [],
  trackers = [],
  selfTrackerId = '',
  editable = false,
  draggablePins = false,
  onMapClick,
  onWaypointDrag,
  focusTarget = null,
  fitTrigger = 0,
  height = '440px',
}) {
  const [mapStyle, setMapStyle] = useState('street');
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const stopMarkersRef = useRef([]);
  const walkerMarkersMapRef = useRef(new Map());
  const fittedLevelRef = useRef(0);
  const styleAppliedRef = useRef('street');

  const onMapClickRef = useRef(onMapClick);
  const onWaypointDragRef = useRef(onWaypointDrag);
  const latestRouteRef = useRef({ routePath, waypoints });

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    onWaypointDragRef.current = onWaypointDrag;
  }, [onWaypointDrag]);

  useEffect(() => {
    latestRouteRef.current = { routePath, waypoints };
  }, [routePath, waypoints]);

  // Initialize free MapLibre GL map with crisp OpenFreeMap vector tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: STREET_STYLE,
      center: [78.35, 13.25], // [lng, lat] Bengaluru -> Tirupati region
      zoom: 7.5,
      attributionControl: { compact: true },
    });

    map.addControl(new NavigationControl({ showCompass: false }), 'top-left');

    map.on('styledata', () => {
      const { routePath: curPath, waypoints: curWps } = latestRouteRef.current;
      syncRouteLineLayers(map, curPath, curWps);
    });

    map.on('load', () => {
      const { routePath: curPath, waypoints: curWps } = latestRouteRef.current;
      syncRouteLineLayers(map, curPath, curWps);
    });

    map.on('click', (e) => {
      if (e.originalEvent?.target?.closest?.('.maplibregl-marker')) return;
      onMapClickRef.current?.({
        lat: Number(e.lngLat.lat.toFixed(5)),
        lng: Number(e.lngLat.lng.toFixed(5)),
      });
    });

    mapRef.current = map;
    const walkerMap = walkerMarkersMapRef.current;

    const resizeTimer = setTimeout(() => {
      map.resize();
    }, 180);

    return () => {
      clearTimeout(resizeTimer);
      stopMarkersRef.current.forEach((m) => m.remove());
      stopMarkersRef.current = [];
      for (const m of walkerMap.values()) m.remove();
      walkerMap.clear();
      map.remove();
      mapRef.current = null;
      fittedLevelRef.current = 0;
    };
  }, []);

  // Switch Street (Esri World Street Map) vs Satellite (Esri World Imagery + labels)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleAppliedRef.current === mapStyle) return;
    styleAppliedRef.current = mapStyle;
    map.setStyle(mapStyle === 'satellite' ? SATELLITE_STYLE : STREET_STYLE);
  }, [mapStyle]);

  // Cursor hint when editable changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = editable ? 'crosshair' : 'grab';
  }, [editable]);

  // Sync route polyline & stop pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!syncRouteLineLayers(map, routePath, waypoints)) {
      map.once('styledata', () => {
        syncRouteLineLayers(map, routePath, waypoints);
      });
    }

    stopMarkersRef.current.forEach((m) => m.remove());
    stopMarkersRef.current = [];

    const validStops = (waypoints || []).filter(
      (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
    );

    validStops.forEach((wp, idx) => {
      const stopType = inferWaypointType(wp, idx, validStops.length);
      const el = document.createElement('div');
      el.className = 'padayatra-stop-icon maplibre-stop-host';
      el.style.zIndex =
        stopType === 'start' || stopType === 'end'
          ? '12'
          : stopType === 'food' || stopType === 'stay'
            ? '10'
            : '8';
      el.innerHTML = buildWaypointMarkerHtml(wp, idx, validStops.length);

      const popup = new Popup({ offset: 18, maxWidth: '240px' }).setHTML(
        buildWaypointPopupHtml(wp, idx, validStops.length, draggablePins)
      );

      const marker = new Marker({
        element: el,
        anchor: 'center',
        draggable: Boolean(draggablePins),
      })
        .setLngLat([Number(wp.lng), Number(wp.lat)])
        .setPopup(popup)
        .addTo(map);

      if (draggablePins) {
        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          onWaypointDragRef.current?.(idx, {
            lat: Number(pos.lat.toFixed(5)),
            lng: Number(pos.lng.toFixed(5)),
          });
        });
      }

      stopMarkersRef.current.push(marker);
    });

    const sourcePath =
      Array.isArray(routePath) && routePath.length >= 2
        ? routePath
        : Array.isArray(waypoints) && waypoints.length >= 2
          ? waypoints
          : [];
    const pathCoords = sourcePath
      .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
      .map((p) => [Number(p.lng), Number(p.lat)]);

    const targetFitLevel =
      pathCoords.length >= 2 || validStops.length >= 2 ? 2 : validStops.length === 1 ? 1 : 0;

    if (targetFitLevel > fittedLevelRef.current) {
      const boundsPts =
        pathCoords.length >= 2
          ? pathCoords
          : validStops.map((w) => [Number(w.lng), Number(w.lat)]);
      if (boundsPts.length === 1) {
        map.flyTo({ center: boundsPts[0], zoom: 14, duration: 500 });
      } else if (boundsPts.length >= 2) {
        const bounds = new LngLatBounds(boundsPts[0], boundsPts[0]);
        boundsPts.forEach((pt) => bounds.extend(pt));
        map.fitBounds(bounds, { padding: 54, maxZoom: 15, duration: 550 });
      }
      fittedLevelRef.current = targetFitLevel;
    }
  }, [waypoints, routePath, draggablePins]);

  // Explicit Fit Route trigger
  useEffect(() => {
    if (!fitTrigger || !mapRef.current) return;
    const map = mapRef.current;
    const pts = [];
    const polylineSource =
      Array.isArray(routePath) && routePath.length >= 2 ? routePath : waypoints;
    (polylineSource || []).forEach((p) => {
      if (Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))) {
        pts.push([Number(p.lng), Number(p.lat)]);
      }
    });
    (trackers || []).forEach((t) => {
      if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng))) {
        pts.push([Number(t.lng), Number(t.lat)]);
      }
    });

    if (pts.length === 1) {
      map.flyTo({ center: pts[0], zoom: 14.5, duration: 600 });
    } else if (pts.length >= 2) {
      const bounds = new LngLatBounds(pts[0], pts[0]);
      pts.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { padding: 54, maxZoom: 15, duration: 600 });
    }
  }, [fitTrigger, waypoints, routePath, trackers]);

  // Live Padayatri human markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const existingMap = walkerMarkersMapRef.current;
    const nextIds = new Set();

    (trackers || []).forEach((tracker) => {
      const id = tracker.id || tracker.trackerId;
      if (!id) return;
      const lat = Number(tracker.lat);
      const lng = Number(tracker.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      nextIds.add(id);
      const isSelf = Boolean(selfTrackerId && id === selfTrackerId);
      const ageMs = tracker.updatedAtMs ? Date.now() - Number(tracker.updatedAtMs) : 0;
      const isLiveNow = ageMs <= 15 * 60 * 1000;
      const html = buildHumanMarkerHtml(tracker, isSelf, isLiveNow);
      const popupHtml = buildWalkerPopupHtml(tracker, isSelf);
      const zIdx = isSelf ? '35' : isLiveNow ? '28' : '15';

      const existing = existingMap.get(id);
      if (existing) {
        animateMarkerTo(existing, lng, lat, 850);
        const el = existing.getElement();
        el.innerHTML = html;
        el.style.zIndex = zIdx;
        existing.getPopup()?.setHTML(popupHtml);
      } else {
        const el = document.createElement('div');
        el.className = `padayatra-human-icon ${isSelf ? 'is-self' : ''}`;
        el.style.zIndex = zIdx;
        el.innerHTML = html;

        const popup = new Popup({ offset: 26, maxWidth: '240px' }).setHTML(popupHtml);
        const marker = new Marker({ element: el, anchor: 'bottom' })
          .setLngLat([lng, lat])
          .setPopup(popup)
          .addTo(map);
        existingMap.set(id, marker);
      }
    });

    for (const [id, marker] of existingMap.entries()) {
      if (!nextIds.has(id)) {
        if (marker.__animRaf) cancelAnimationFrame(marker.__animRaf);
        marker.remove();
        existingMap.delete(id);
      }
    }
  }, [trackers, selfTrackerId]);

  // Fly or smoothly glide to focused stop or participant (street-level when zoom provided)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    const lat = Number(focusTarget.lat);
    const lng = Number(focusTarget.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const desiredZoom = Number.isFinite(Number(focusTarget.zoom))
      ? Number(focusTarget.zoom)
      : Math.max(map.getZoom(), 15);
    map.flyTo({
      center: [lng, lat],
      zoom: desiredZoom,
      duration: 650,
    });
  }, [focusTarget]);

  return (
    <div className="leaflet-map-host">
      <div
        ref={containerRef}
        className="leaflet-route-canvas"
        style={{ height }}
        aria-label="Padayatra Live Route Map"
      />
      <div className="map-style-toggle" role="group" aria-label="Map layer">
        <button
          type="button"
          className={`map-style-btn ${mapStyle === 'street' ? 'is-active' : ''}`}
          onClick={() => setMapStyle('street')}
        >
          Map
        </button>
        <button
          type="button"
          className={`map-style-btn ${mapStyle === 'satellite' ? 'is-active' : ''}`}
          onClick={() => setMapStyle('satellite')}
        >
          Satellite
        </button>
      </div>
    </div>
  );
}
