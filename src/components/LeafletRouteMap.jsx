import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { inferWaypointType } from '../lib/routeHelpers';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createHumanMarkerIcon(tracker, isSelf) {
  const safeName = escapeHtml(tracker.name || 'Padayatri');
  const pct = Number.isFinite(Number(tracker.progressPct)) ? `${tracker.progressPct}%` : '';

  const svgBody = `
    <svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
      <circle cx="18" cy="7.2" r="3.6" fill="${isSelf ? '#14532d' : '#6e1d21'}" />
      <path d="M16.2 11.4c1.2-.5 2.6-.4 3.6.3l4.2 3.2c.7.5.8 1.5.3 2.1-.5.6-1.4.7-2.1.2l-2.6-2-.8 4.9 4 4.8c.3.4.5.9.5 1.4v4.4c0 .9-.7 1.6-1.6 1.6s-1.6-.7-1.6-1.6v-3.8l-3.6-4.1-2.5 3.6-1.3 4.6c-.2.8-1.1 1.3-1.9 1.1-.8-.2-1.3-1.1-1.1-1.9l1.4-5.1c.1-.3.2-.5.4-.7l2.9-4.1.9-4.8-2.4 1.6-.8 2.8c-.2.8-1.1 1.2-1.8 1-.8-.2-1.2-1.1-1-1.8l1-3.5c.1-.4.4-.7.7-.9l3.7-2.6z" fill="${isSelf ? '#166534' : '#7b1e23'}" />
      <path d="M16.7 11.4c1.3-.3 2.7.2 3.4 1.2l-.9 5.3-3.2-.7.7-5.8z" fill="#e09a2b" />
    </svg>
  `;

  return L.divIcon({
    className: `padayatra-human-icon ${isSelf ? 'is-self' : ''}`,
    iconSize: [44, 58],
    iconAnchor: [22, 28],
    popupAnchor: [0, -24],
    html: `
      <div class="human-marker-wrap ${isSelf ? 'is-self' : ''}">
        <div class="human-marker-pulse"></div>
        <div class="human-marker-avatar">${svgBody}</div>
        <div class="human-marker-label">
          <span>${safeName}</span>
          ${pct ? `<small>${pct}</small>` : ''}
        </div>
      </div>
    `,
  });
}

const FOOD_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>';
const STAY_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
const FLAG_SVG =
  '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>';

function createWaypointIcon(wp, index, total) {
  const stopType = inferWaypointType(wp, index, total);
  const safeTitle = escapeHtml(wp.name || `Stop ${index + 1}`);

  let badgeHtml = String(index + 1);
  let roleClass = 'is-stop';

  if (stopType === 'start') {
    badgeHtml = `${FLAG_SVG} <span>START</span>`;
    roleClass = 'is-start';
  } else if (stopType === 'end') {
    badgeHtml = `${FLAG_SVG} <span>GOAL</span>`;
    roleClass = 'is-end';
  } else if (stopType === 'food') {
    badgeHtml = `${FOOD_SVG} <span>FOOD</span>`;
    roleClass = 'is-food';
  } else if (stopType === 'stay') {
    badgeHtml = `${STAY_SVG} <span>STAY</span>`;
    roleClass = 'is-stay';
  }

  return L.divIcon({
    className: 'padayatra-stop-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `
      <div class="route-stop-wrap ${roleClass}" title="${safeTitle}">
        <span class="route-stop-pin">${badgeHtml}</span>
        <span class="route-stop-caption">${safeTitle}</span>
      </div>
    `,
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
  const hasAutoFittedRef = useRef(false);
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
      hasAutoFittedRef.current = false;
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
      const typeLabel =
        stopType === 'start'
          ? 'Starting Point'
          : stopType === 'end'
            ? 'Final Destination'
            : stopType === 'food'
              ? 'Food / Prasadam Point'
              : stopType === 'stay'
                ? 'Night Stay Point'
                : `Checkpoint #${idx + 1}`;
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
      marker.bindPopup(
        `<strong>${escapeHtml(wp.name || `Stop ${idx + 1}`)}</strong><br/><small>${typeLabel}</small>${
          wp.note ? `<div style="margin-top:4px;font-size:12px;">${escapeHtml(wp.note)}</div>` : ''
        }${editable ? '<div style="margin-top:4px;font-size:11px;color:#666;">Drag pin to adjust spot</div>' : ''}`
      );
      marker.addTo(stopsLayer);
    });

    if (!hasAutoFittedRef.current && (latLngs.length >= 2 || validStops.length >= 1)) {
      const boundsPts = latLngs.length >= 2 ? latLngs : validStops.map((w) => [w.lat, w.lng]);
      if (boundsPts.length === 1) {
        map.setView(boundsPts[0], 13);
      } else {
        map.fitBounds(L.latLngBounds(boundsPts), { padding: [46, 46], maxZoom: 15 });
      }
      hasAutoFittedRef.current = true;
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
      const popupHtml = `
        <div class="walker-popup-card">
          <strong>${escapeHtml(tracker.name || 'Padayatri')}${isSelf ? ' (You)' : ''}</strong>
          <div>Route Progress: <strong>${Number(tracker.progressPct) || 0}%</strong></div>
          ${
            Number(tracker.remainingKm) > 0
              ? `<div>Remaining: <strong>${tracker.remainingKm} km</strong></div>`
              : ''
          }
          ${
            tracker.nextStopName
              ? `<div>Near: ${escapeHtml(tracker.nextStopName)}</div>`
              : ''
          }
        </div>
      `;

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
