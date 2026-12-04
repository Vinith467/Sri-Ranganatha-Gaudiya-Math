import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { inferWaypointType } from '../lib/routeHelpers';
import {
  buildHumanMarkerHtml,
  buildWalkerPopupHtml,
  buildWaypointMarkerHtml,
  buildWaypointPopupHtml,
} from '../lib/mapMarkerHtml';

function createHumanMarkerIcon(tracker, isSelf) {
  return L.divIcon({
    className: `padayatra-human-icon ${isSelf ? 'is-self' : ''}`,
    iconSize: [44, 58],
    iconAnchor: [22, 42],
    popupAnchor: [0, -34],
    html: buildHumanMarkerHtml(tracker, isSelf),
  });
}

function createWaypointIcon(wp, index, total) {
  return L.divIcon({
    className: 'padayatra-stop-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: buildWaypointMarkerHtml(wp, index, total),
  });
}

export function LeafletRouteMap({
  waypoints = [],
  routePath = [],
  trackers = [],
  selfTrackerId = '',
  editable = false,
  onMapClick,
  onWaypointDrag,
  focusTarget = null,
  fitTrigger = 0,
  height = '440px',
}) {
  const [mapStyle, setMapStyle] = useState('street');
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const baseTilesRef = useRef(null);
  const routeLayerRef = useRef(null);
  const stopsLayerRef = useRef(null);
  const walkersLayerRef = useRef(null);
  const walkerMarkersMapRef = useRef(new Map());
  const hasAutoFittedRef = useRef(0);
  const onMapClickRef = useRef(onMapClick);
  const onWaypointDragRef = useRef(onWaypointDrag);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    onWaypointDragRef.current = onWaypointDrag;
  }, [onWaypointDrag]);

  // Initialize Leaflet map instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [13.25, 78.35], // Bengaluru -> Tirupati region default
      zoom: 8,
      zoomControl: true,
    });

    const baseTiles = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);
    const stopsLayer = L.layerGroup().addTo(map);
    const walkersLayer = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      onMapClickRef.current?.({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    });

    mapRef.current = map;
    baseTilesRef.current = baseTiles;
    routeLayerRef.current = routeLayer;
    stopsLayerRef.current = stopsLayer;
    walkersLayerRef.current = walkersLayer;
    const markersMap = walkerMarkersMapRef.current;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      baseTilesRef.current = null;
      routeLayerRef.current = null;
      stopsLayerRef.current = null;
      walkersLayerRef.current = null;
      markersMap.clear();
      hasAutoFittedRef.current = 0;
    };
  }, []);

  // Swap clean Esri World Street Map / Satellite (Esri World Imagery + road & place labels)
  useEffect(() => {
    const baseTiles = baseTilesRef.current;
    if (!baseTiles) return;
    baseTiles.clearLayers();

    if (mapStyle === 'satellite') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxNativeZoom: 18,
          maxZoom: 20,
        }
      ).addTo(baseTiles);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 18,
          maxZoom: 20,
        }
      ).addTo(baseTiles);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 18,
          maxZoom: 20,
        }
      ).addTo(baseTiles);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri',
          maxNativeZoom: 18,
          maxZoom: 20,
        }
      ).addTo(baseTiles);
    }
  }, [mapStyle]);

  // Update cursor hint when editable changes
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.style.cursor = editable ? 'crosshair' : 'grab';
  }, [editable]);

  // Render route polyline & stop markers
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    const stopsLayer = stopsLayerRef.current;
    if (!map || !routeLayer || !stopsLayer) return;

    routeLayer.clearLayers();
    stopsLayer.clearLayers();

    const polylineSource =
      Array.isArray(routePath) && routePath.length >= 2 ? routePath : waypoints;
    const latLngs = (polylineSource || [])
      .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
      .map((p) => [Number(p.lat), Number(p.lng)]);

    if (latLngs.length >= 2) {
      // Soft outer gold aura + inner maroon walking route line
      L.polyline(latLngs, {
        color: '#e5a93c',
        weight: 8,
        opacity: 0.45,
        lineJoin: 'round',
      }).addTo(routeLayer);

      L.polyline(latLngs, {
        color: '#7b1e23',
        weight: 4.5,
        opacity: 0.92,
        dashArray: '10 6',
        lineJoin: 'round',
      }).addTo(routeLayer);
    }

    const validStops = (waypoints || []).filter(
      (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
    );

    validStops.forEach((wp, idx) => {
      const stopType = inferWaypointType(wp, idx, validStops.length);
      const marker = L.marker([Number(wp.lat), Number(wp.lng)], {
        icon: createWaypointIcon(wp, idx, validStops.length),
        draggable: Boolean(editable),
        zIndexOffset:
          stopType === 'start' || stopType === 'end'
            ? 340
            : stopType === 'food' || stopType === 'stay'
              ? 280
              : 200,
      });
      if (editable) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onWaypointDragRef.current?.(idx, {
            lat: Number(pos.lat.toFixed(5)),
            lng: Number(pos.lng.toFixed(5)),
          });
        });
      }
      marker.bindPopup(buildWaypointPopupHtml(wp, idx, validStops.length, editable));
      marker.addTo(stopsLayer);
    });

    const targetFitLevel = latLngs.length >= 2 || validStops.length >= 2 ? 2 : validStops.length === 1 ? 1 : 0;
    if (targetFitLevel > hasAutoFittedRef.current) {
      const boundsPts = latLngs.length >= 2 ? latLngs : validStops.map((w) => [w.lat, w.lng]);
      if (boundsPts.length === 1) {
        map.setView(boundsPts[0], 13);
      } else if (boundsPts.length >= 2) {
        map.fitBounds(L.latLngBounds(boundsPts), { padding: [46, 46], maxZoom: 15 });
      }
      hasAutoFittedRef.current = targetFitLevel;
    }
  }, [waypoints, routePath, editable]);

  // Explicit recenter/fit trigger
  useEffect(() => {
    if (!fitTrigger || !mapRef.current) return;
    const map = mapRef.current;
    const pts = [];
    const polylineSource =
      Array.isArray(routePath) && routePath.length >= 2 ? routePath : waypoints;
    (polylineSource || []).forEach((p) => {
      if (Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))) {
        pts.push([Number(p.lat), Number(p.lng)]);
      }
    });
    (trackers || []).forEach((t) => {
      if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng))) {
        pts.push([Number(t.lat), Number(t.lng)]);
      }
    });
    if (pts.length === 1) {
      map.flyTo(pts[0], 14, { duration: 0.7 });
    } else if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [46, 46], maxZoom: 15 });
    }
  }, [fitTrigger, waypoints, routePath, trackers]);

  // Smoothly update live human walker markers
  useEffect(() => {
    const walkersLayer = walkersLayerRef.current;
    if (!walkersLayer) return;

    const existingMap = walkerMarkersMapRef.current;
    const nextIds = new Set();

    (trackers || []).forEach((tracker) => {
      const id = tracker.id || tracker.trackerId;
      if (!id) return;
      nextIds.add(id);

      const latLng = [Number(tracker.lat), Number(tracker.lng)];
      const isSelf = Boolean(selfTrackerId && id === selfTrackerId);
      const popupHtml = buildWalkerPopupHtml(tracker, isSelf);

      const existingMarker = existingMap.get(id);
      if (existingMarker) {
        existingMarker.setLatLng(latLng);
        existingMarker.setIcon(createHumanMarkerIcon(tracker, isSelf));
        existingMarker.setZIndexOffset(isSelf ? 1000 : 700);
        existingMarker.setPopupContent(popupHtml);
      } else {
        const marker = L.marker(latLng, {
          icon: createHumanMarkerIcon(tracker, isSelf),
          zIndexOffset: isSelf ? 1000 : 700,
        });
        marker.bindPopup(popupHtml);
        marker.addTo(walkersLayer);
        existingMap.set(id, marker);
      }
    });

    for (const [id, marker] of existingMap.entries()) {
      if (!nextIds.has(id)) {
        walkersLayer.removeLayer(marker);
        existingMap.delete(id);
      }
    }
  }, [trackers, selfTrackerId]);

  // Fly to focused participant or search place
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    const lat = Number(focusTarget.lat);
    const lng = Number(focusTarget.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.75 });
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
