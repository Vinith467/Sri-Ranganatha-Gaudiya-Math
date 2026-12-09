import React, { useEffect, useRef, useState } from 'react';
import { loadGoogleMapsApi } from '../lib/googleMaps';
import {
  buildHumanMarkerHtml,
  buildWalkerPopupHtml,
  buildWaypointMarkerHtml,
  buildWaypointPopupHtml,
} from '../lib/mapMarkerHtml';
import { inferWaypointType } from '../lib/routeHelpers';

function makeHtmlOverlay(google, opts) {
  class HtmlOverlay extends google.maps.OverlayView {
    constructor(config) {
      super();
      this.position = new google.maps.LatLng(config.lat, config.lng);
      this.html = config.html;
      this.zIndex = config.zIndex || 100;
      this.anchorY = config.anchorY || 'center';
      this.draggable = Boolean(config.draggable);
      this.onClick = config.onClick;
      this.onDragEnd = config.onDragEnd;
      this.div = null;
      this.dragging = false;
      this.moved = false;
      this.setMap(config.map);
    }

    onAdd() {
      const div = document.createElement('div');
      div.style.position = 'absolute';
      div.style.zIndex = String(this.zIndex);
      div.style.transform =
        this.anchorY === 'bottom' ? 'translate(-50%, -82%)' : 'translate(-50%, -50%)';
      div.style.cursor = this.draggable ? 'grab' : 'pointer';
      div.style.userSelect = 'none';
      div.innerHTML = this.html;

      div.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.moved) {
          this.moved = false;
          return;
        }
        this.onClick?.(this);
      });

      if (this.draggable) {
        div.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.dragging = true;
          this.moved = false;
          div.style.cursor = 'grabbing';
          const map = this.getMap();
          if (map) map.setOptions({ draggable: false });

          const startX = e.clientX;
          const startY = e.clientY;
          const proj = this.getProjection();
          const startPx = proj?.fromLatLngToDivPixel(this.position);

          const onMove = (ev) => {
            if (!this.dragging || !startPx || !proj) return;
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.moved = true;
            const nextPx = new google.maps.Point(startPx.x + dx, startPx.y + dy);
            const nextLatLng = proj.fromDivPixelToLatLng(nextPx);
            if (nextLatLng) {
              this.position = nextLatLng;
              this.draw();
            }
          };

          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            this.dragging = false;
            div.style.cursor = 'grab';
            if (map) map.setOptions({ draggable: true });
            if (this.moved) {
              this.onDragEnd?.({
                lat: Number(this.position.lat().toFixed(5)),
                lng: Number(this.position.lng().toFixed(5)),
              });
            }
          };

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      }

      this.div = div;
      const panes = this.getPanes();
      panes?.overlayMouseTarget.appendChild(div);
    }

    draw() {
      if (!this.div) return;
      const proj = this.getProjection();
      if (!proj) return;
      const pt = proj.fromLatLngToDivPixel(this.position);
      if (pt) {
        this.div.style.left = `${pt.x}px`;
        this.div.style.top = `${pt.y}px`;
      }
    }

    onRemove() {
      if (this.div?.parentNode) {
        this.div.parentNode.removeChild(this.div);
      }
      this.div = null;
    }

    update({ lat, lng, html, zIndex }) {
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        this.position = new google.maps.LatLng(lat, lng);
      }
      if (typeof html === 'string' && this.div) {
        this.html = html;
        this.div.innerHTML = html;
      }
      if (Number.isFinite(zIndex) && this.div) {
        this.zIndex = zIndex;
        this.div.style.zIndex = String(zIndex);
      }
      this.draw();
    }
  }

  return new HtmlOverlay(opts);
}

export function GoogleRouteMap({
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
  onLoadError,
}) {
  const [mapReady, setMapReady] = useState(false);
  const containerRef = useRef(null);
  const googleRef = useRef(null);
  const mapRef = useRef(null);
  const infoWindowRef = useRef(null);
  const polylinesRef = useRef([]);
  const stopOverlaysRef = useRef([]);
  const walkerOverlaysMapRef = useRef(new Map());
  const fittedLevelRef = useRef(0);

  const onMapClickRef = useRef(onMapClick);
  const onWaypointDragRef = useRef(onWaypointDrag);
  const onLoadErrorRef = useRef(onLoadError);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    onWaypointDragRef.current = onWaypointDrag;
  }, [onWaypointDrag]);

  useEffect(() => {
    onLoadErrorRef.current = onLoadError;
  }, [onLoadError]);

  // Initialize official Google Maps instance
  useEffect(() => {
    let cancelled = false;
    const walkerMap = walkerOverlaysMapRef.current;

    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled || !containerRef.current) return;
        googleRef.current = google;

        const map = new google.maps.Map(containerRef.current, {
          center: { lat: 13.25, lng: 78.35 },
          zoom: 8,
          mapTypeId: google.maps.MapTypeId.ROADMAP,
          mapTypeControl: true,
          mapTypeControlOptions: {
            style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
            position: google.maps.ControlPosition.TOP_RIGHT,
          },
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: 'greedy',
        });

        infoWindowRef.current = new google.maps.InfoWindow();

        map.addListener('click', (e) => {
          infoWindowRef.current?.close();
          if (!e?.latLng) return;
          onMapClickRef.current?.({
            lat: Number(e.latLng.lat().toFixed(5)),
            lng: Number(e.latLng.lng().toFixed(5)),
          });
        });

        mapRef.current = map;
        setMapReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          onLoadErrorRef.current?.(err);
        }
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      stopOverlaysRef.current.forEach((o) => o.setMap(null));
      stopOverlaysRef.current = [];
      for (const o of walkerMap.values()) o.setMap(null);
      walkerMap.clear();
      infoWindowRef.current?.close();
      mapRef.current = null;
      fittedLevelRef.current = 0;
    };
  }, []);

  // Update cursor hint
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setOptions({ draggableCursor: editable ? 'crosshair' : 'grab' });
  }, [editable, mapReady]);

  // Draw route path + stop markers
  useEffect(() => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!mapReady || !google || !map) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    stopOverlaysRef.current.forEach((o) => o.setMap(null));
    stopOverlaysRef.current = [];

    const sourcePath =
      Array.isArray(routePath) && routePath.length >= 2
        ? routePath
        : Array.isArray(waypoints) && waypoints.length >= 2
          ? waypoints
          : [];

    const pathCoords = sourcePath
      .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
      .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }));

    if (pathCoords.length >= 2) {
      const aura = new google.maps.Polyline({
        path: pathCoords,
        strokeColor: '#e5a93c',
        strokeOpacity: 0.48,
        strokeWeight: 8,
        zIndex: 10,
        map,
      });
      const mainLine = new google.maps.Polyline({
        path: pathCoords,
        strokeColor: '#7b1e23',
        strokeOpacity: 0.94,
        strokeWeight: 4.5,
        zIndex: 12,
        map,
      });
      polylinesRef.current = [aura, mainLine];
    }

    const validStops = (waypoints || []).filter(
      (w) => Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng))
    );

    validStops.forEach((wp, idx) => {
      const stopType = inferWaypointType(wp, idx, validStops.length);
      const overlay = makeHtmlOverlay(google, {
        map,
        lat: Number(wp.lat),
        lng: Number(wp.lng),
        html: buildWaypointMarkerHtml(wp, idx, validStops.length),
        draggable: Boolean(draggablePins),
        zIndex:
          stopType === 'start' || stopType === 'end'
            ? 340
            : stopType === 'food' || stopType === 'stay' || stopType === 'breakfast'
              ? 280
              : 200,
        onClick: (ov) => {
          if (!infoWindowRef.current) return;
          infoWindowRef.current.setContent(
            buildWaypointPopupHtml(wp, idx, validStops.length, draggablePins)
          );
          infoWindowRef.current.setPosition(ov.position);
          infoWindowRef.current.open(map);
        },
        onDragEnd: (coords) => {
          onWaypointDragRef.current?.(idx, coords);
        },
      });
      stopOverlaysRef.current.push(overlay);
    });

    const targetFitLevel =
      pathCoords.length >= 2 || validStops.length >= 2 ? 2 : validStops.length === 1 ? 1 : 0;

    if (targetFitLevel > fittedLevelRef.current) {
      const boundsPts =
        pathCoords.length >= 2
          ? pathCoords
          : validStops.map((w) => ({ lat: Number(w.lat), lng: Number(w.lng) }));

      if (boundsPts.length === 1) {
        map.setCenter(boundsPts[0]);
        map.setZoom(14);
      } else if (boundsPts.length >= 2) {
        const bounds = new google.maps.LatLngBounds();
        boundsPts.forEach((pt) => bounds.extend(pt));
        map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
      }
      fittedLevelRef.current = targetFitLevel;
    }
  }, [mapReady, waypoints, routePath, draggablePins]);

  // Explicit Fit Route trigger
  useEffect(() => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!fitTrigger || !mapReady || !google || !map) return;

    const pts = [];
    const polylineSource =
      Array.isArray(routePath) && routePath.length >= 2 ? routePath : waypoints;
    (polylineSource || []).forEach((p) => {
      if (Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))) {
        pts.push({ lat: Number(p.lat), lng: Number(p.lng) });
      }
    });
    (trackers || []).forEach((t) => {
      if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng))) {
        pts.push({ lat: Number(t.lat), lng: Number(t.lng) });
      }
    });

    if (pts.length === 1) {
      map.panTo(pts[0]);
      map.setZoom(15);
    } else if (pts.length >= 2) {
      const bounds = new google.maps.LatLngBounds();
      pts.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    }
  }, [fitTrigger, mapReady, waypoints, routePath, trackers]);

  // Live human walker markers
  useEffect(() => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!mapReady || !google || !map) return;

    const existingMap = walkerOverlaysMapRef.current;
    const nextIds = new Set();

    (trackers || []).forEach((tracker) => {
      const id = tracker.id || tracker.trackerId;
      if (!id) return;
      const lat = Number(tracker.lat);
      const lng = Number(tracker.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      nextIds.add(id);
      const isSelf = Boolean(selfTrackerId && id === selfTrackerId);
      const html = buildHumanMarkerHtml(tracker, isSelf);
      const zIndex = isSelf ? 1000 : 700;

      const existing = existingMap.get(id);
      if (existing) {
        existing.update({ lat, lng, html, zIndex });
        existing.onClick = (ov) => {
          if (!infoWindowRef.current) return;
          infoWindowRef.current.setContent(buildWalkerPopupHtml(tracker, isSelf));
          infoWindowRef.current.setPosition(ov.position);
          infoWindowRef.current.open(map);
        };
      } else {
        const overlay = makeHtmlOverlay(google, {
          map,
          lat,
          lng,
          html,
          zIndex,
          anchorY: 'bottom',
          onClick: (ov) => {
            if (!infoWindowRef.current) return;
            infoWindowRef.current.setContent(buildWalkerPopupHtml(tracker, isSelf));
            infoWindowRef.current.setPosition(ov.position);
            infoWindowRef.current.open(map);
          },
        });
        existingMap.set(id, overlay);
      }
    });

    for (const [id, overlay] of existingMap.entries()) {
      if (!nextIds.has(id)) {
        overlay.setMap(null);
        existingMap.delete(id);
      }
    }
  }, [mapReady, trackers, selfTrackerId]);

  // Fly to focused walker or stop
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusTarget) return;
    const lat = Number(focusTarget.lat);
    const lng = Number(focusTarget.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.panTo({ lat, lng });
    if ((map.getZoom() || 0) < 14) {
      map.setZoom(14);
    }
  }, [mapReady, focusTarget]);

  return (
    <div className="leaflet-map-host">
      <div
        ref={containerRef}
        className="google-route-canvas"
        style={{ height }}
        aria-label="Padayatra Live Google Map"
      />
    </div>
  );
}
