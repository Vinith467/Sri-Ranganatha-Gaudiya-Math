import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Coffee,
  Flag,
  LocateFixed,
  Lock,
  MapPin,
  Moon,
  Navigation,
  Plus,
  Route,
  Save,
  Search,
  Trash2,
  Unlock,
  Users,
  Utensils,
} from 'lucide-react';
import {
  fetchGoogleRoadRoute,
  getGooglePlaceCoordinates,
  isGoogleMapsConfigured,
  searchGooglePlaces,
} from '../lib/googleMaps';
import {
  computeTotalPathKm,
  enrichTrackersWithProgress,
  fetchRoadRouteGeometry,
  formatTrackerAgo,
  getRouteDayNumbers,
  getWaypointDay,
  inferWaypointType,
  parseCoordsOrMapsUrl,
  reverseGeocodeCoords,
  searchPlacesAutocomplete,
} from '../lib/routeHelpers';
import {
  deleteLiveTracker,
  saveEventRoute,
  subscribeEventLiveTrackers,
} from '../services/eventService';
import { RouteMapView } from './RouteMapView';

const STOP_TYPE_OPTIONS = [
  { value: 'start', label: 'Start', icon: Flag },
  { value: 'checkpoint', label: 'Checkpoint', icon: MapPin },
  { value: 'breakfast', label: 'Breakfast Point', icon: Coffee },
  { value: 'food', label: 'Lunch Point', icon: Utensils },
  { value: 'stay', label: 'Halting Point', icon: Moon },
  { value: 'end', label: 'End', icon: Flag },
];

export function AdminRouteMapPanel(props) {
  const matchedEvent = (props.events || []).find((e) => e.id === props.selectedEventId);
  const hydratedKey = matchedEvent ? `ready_${matchedEvent.id}` : 'waiting';
  return <AdminRouteMapEditor key={hydratedKey} {...props} />;
}

function AdminRouteMapEditor({
  events = [],
  loadingEvents = false,
  selectedEventId,
  onSelectEvent,
  onRouteSaved,
  onNotice,
}) {
  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  const [routeEnabled, setRouteEnabled] = useState(
    () => selectedEvent?.routeEnabled !== false
  );
  const [routeName, setRouteName] = useState(
    () => selectedEvent?.routeName || selectedEvent?.title || ''
  );
  const [waypoints, setWaypoints] = useState(() =>
    Array.isArray(selectedEvent?.routeWaypoints) ? selectedEvent.routeWaypoints : []
  );
  const [routePath, setRoutePath] = useState(() =>
    Array.isArray(selectedEvent?.routePath) ? selectedEvent.routePath : []
  );
  const [routeDistanceKm, setRouteDistanceKm] = useState(
    () => Number(selectedEvent?.routeDistanceKm) || 0
  );
  const [nextStopType, setNextStopType] = useState(() =>
    Array.isArray(selectedEvent?.routeWaypoints) && selectedEvent.routeWaypoints.length > 0
      ? 'checkpoint'
      : 'start'
  );
  const [totalDays, setTotalDays] = useState(() =>
    getRouteDayNumbers(
      Array.isArray(selectedEvent?.routeWaypoints) ? selectedEvent.routeWaypoints : [],
      selectedEvent?.routeTotalDays || 1
    ).length
  );
  const [activeDay, setActiveDay] = useState(1);
  const [dayListFilter, setDayListFilter] = useState('all');
  const [pinsLocked, setPinsLocked] = useState(true);
  const [mapClickToAdd, setMapClickToAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [calculatingPath, setCalculatingPath] = useState(false);
  const [autoSyncLabel, setAutoSyncLabel] = useState('Synced live');

  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [rawLiveTrackers, setRawLiveTrackers] = useState([]);

  const liveTrackers = useMemo(
    () =>
      enrichTrackersWithProgress(rawLiveTrackers, routePath, waypoints).sort(
        (a, b) => (Number(b.coveredKm) || 0) - (Number(a.coveredKm) || 0)
      ),
    [rawLiveTrackers, routePath, waypoints]
  );

  const dirtyRef = useRef(false);
  const googleActive = isGoogleMapsConfigured();

  // Subscribe to live Padayatris for the selected event
  useEffect(() => {
    if (!selectedEventId) return () => {};
    const unsub = subscribeEventLiveTrackers(
      selectedEventId,
      (rows) => setRawLiveTrackers(rows),
      (err) => {
        if (err?.code === 'permission-denied') {
          onNotice?.(
            'Live tracking requires publishing the updated firestore.rules (with match /live_trackers/{trackerId}).'
          );
        }
      }
    );
    return () => unsub();
  }, [selectedEventId, onNotice]);

  const hasEventDoc = Boolean(selectedEvent);

  // Auto-save any route edits to Firestore so Public & Admin stay in sync automatically
  useEffect(() => {
    if (!selectedEventId || !hasEventDoc || !dirtyRef.current) return () => {};

    const timer = setTimeout(async () => {
      setAutoSyncLabel('Saving live...');
      try {
        const distanceToSave = routeDistanceKm || computeTotalPathKm(routePath);
        const saved = await saveEventRoute(selectedEventId, {
          routeEnabled,
          routeName: routeName || selectedEvent?.title || '',
          routeTotalDays: totalDays,
          routeWaypoints: waypoints,
          routePath,
          routeDistanceKm: distanceToSave,
        });
        dirtyRef.current = false;
        setAutoSyncLabel('Saved live to website');
        onRouteSaved?.(selectedEventId, saved);
      } catch {
        setAutoSyncLabel('Auto-save pending (click Save)');
      }
    }, 550);

    return () => clearTimeout(timer);
  }, [
    selectedEventId,
    hasEventDoc,
    selectedEvent?.title,
    routeEnabled,
    routeName,
    totalDays,
    waypoints,
    routePath,
    routeDistanceKm,
    onRouteSaved,
  ]);

  const runPlaceLookup = async (q, bias) => {
    const directCoords = parseCoordsOrMapsUrl(q);
    if (directCoords) return [directCoords];

    if (googleActive && !/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(q)) {
      try {
        const gResults = await searchGooglePlaces(q, bias);
        if (gResults.length > 0) return gResults;
      } catch {
        // Fallback to server proxy
      }
    }
    return searchPlacesAutocomplete(q, bias);
  };

  // Rapido/Google-Maps style live type-as-you-type autocomplete (debounced 260ms)
  useEffect(() => {
    const q = placeQuery.trim();
    if (q.length < 2) return () => {};

    let active = true;
    const bias = waypoints.length > 0 ? waypoints[waypoints.length - 1] : null;
    const timer = setTimeout(async () => {
      if (active) setSearchingPlaces(true);
      try {
        const results = await runPlaceLookup(q, bias);
        if (active) setPlaceResults(results);
      } catch {
        if (active) setPlaceResults([]);
      } finally {
        if (active) setSearchingPlaces(false);
      }
    }, 260);

    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeQuery, waypoints]);

  const visiblePlaceResults = placeQuery.trim().length >= 2 ? placeResults : [];

  const rebuildRoadPath = async (nextWaypoints) => {
    if (nextWaypoints.length < 2) {
      dirtyRef.current = true;
      setRoutePath([]);
      setRouteDistanceKm(0);
      return { routePath: [], distanceKm: 0 };
    }
    setCalculatingPath(true);
    try {
      let result = null;
      if (googleActive) {
        result = await fetchGoogleRoadRoute(nextWaypoints);
      }
      if (!result) {
        result = await fetchRoadRouteGeometry(nextWaypoints);
      }
      dirtyRef.current = true;
      setRoutePath(result.routePath);
      setRouteDistanceKm(result.distanceKm);
      return result;
    } finally {
      setCalculatingPath(false);
    }
  };

  const defaultStopNameForType = (type, count, dayNum = activeDay) => {
    if (type === 'start') return `Day ${dayNum} Start`;
    if (type === 'breakfast') return `Day ${dayNum} Breakfast Point`;
    if (type === 'food') return `Day ${dayNum} Lunch Point`;
    if (type === 'stay') return `Day ${dayNum} Halting Point`;
    if (type === 'end') return `Day ${dayNum} End`;
    return `Day ${dayNum} Checkpoint ${count}`;
  };

  const handleAddWaypoint = async ({
    name,
    lat,
    lng,
    stopType,
    dayNumber,
    autoResolveName = false,
  }) => {
    const typeToUse = stopType || nextStopType;
    const dayToUse = Math.max(1, parseInt(dayNumber ?? activeDay, 10) || 1);
    const stopId = `wp_${Date.now().toString(36)}`;
    const nextStop = {
      id: stopId,
      name: name || defaultStopNameForType(typeToUse, waypoints.length + 1, dayToUse),
      stopType: typeToUse,
      dayNumber: dayToUse,
      note: '',
      lat: Number(lat),
      lng: Number(lng),
    };
    const nextWaypoints = [...waypoints, nextStop];
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setWaypoints(nextWaypoints);
    setFocusTarget({ lat: nextStop.lat, lng: nextStop.lng, ts: Date.now() });
    if (typeToUse === 'start') {
      setNextStopType('checkpoint');
    }
    if (nextWaypoints.length >= 2) {
      await rebuildRoadPath(nextWaypoints);
    }

    if (autoResolveName) {
      reverseGeocodeCoords(lat, lng).then((resolved) => {
        if (!resolved?.shortName) return;
        dirtyRef.current = true;
        setAutoSyncLabel('Saving live...');
        setWaypoints((prev) =>
          prev.map((w) => (w.id === stopId ? { ...w, name: resolved.shortName } : w))
        );
      });
    }
  };

  const handleAddDay = () => {
    const nextDay = totalDays + 1;
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setTotalDays(nextDay);
    setActiveDay(nextDay);
    setNextStopType('start');
  };

  const dayNumbers = useMemo(
    () => getRouteDayNumbers(waypoints, totalDays),
    [waypoints, totalDays]
  );

  const visibleCheckpointEntries = useMemo(() => {
    return waypoints
      .map((wp, idx) => ({ wp, idx, day: getWaypointDay(wp) }))
      .filter((entry) => dayListFilter === 'all' || entry.day === Number(dayListFilter));
  }, [waypoints, dayListFilter]);

  const handleSelectSearchPlace = async (place) => {
    let resolved = place;
    if (place.needsDetails && (place.placeId || place.placePrediction)) {
      setSearchingPlaces(true);
      try {
        const coords = await getGooglePlaceCoordinates(place);
        resolved = { ...place, ...coords };
      } catch (err) {
        onNotice?.(err?.message || 'Could not resolve place coordinates.');
        setSearchingPlaces(false);
        return;
      } finally {
        setSearchingPlaces(false);
      }
    }

    await handleAddWaypoint({
      name: resolved.shortName,
      lat: resolved.lat,
      lng: resolved.lng,
      stopType: nextStopType,
    });
    setPlaceResults([]);
    setPlaceQuery('');
  };

  const handlePlaceSearchSubmit = async (e) => {
    e.preventDefault();
    const q = placeQuery.trim();
    if (q.length < 2) return;
    setSearchingPlaces(true);
    try {
      const bias = waypoints.length > 0 ? waypoints[waypoints.length - 1] : null;
      const results = await runPlaceLookup(q, bias);
      setPlaceResults(results);
      if (results.length === 0) {
        onNotice?.(
          'No exact match found. Try a shorter area name (e.g. "Peenya", "Hesaraghatta"), paste a Google Maps link, or click directly on the map!'
        );
      }
    } catch {
      onNotice?.('Place search unavailable right now. Click directly on the map to add a stop.');
    } finally {
      setSearchingPlaces(false);
    }
  };

  const handleMoveWaypoint = async (idx, dir) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= waypoints.length) return;
    const copy = [...waypoints];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setWaypoints(copy);
    await rebuildRoadPath(copy);
  };

  const handleRemoveWaypoint = async (idx) => {
    const next = waypoints.filter((_, i) => i !== idx);
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setWaypoints(next);
    await rebuildRoadPath(next);
  };

  const handleWaypointDrag = async (idx, coords) => {
    const targetStop = waypoints[idx];
    if (!targetStop) return;
    const targetId = targetStop.id;
    const next = waypoints.map((wp, i) =>
      i === idx ? { ...wp, lat: Number(coords.lat), lng: Number(coords.lng) } : wp
    );
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setWaypoints(next);
    if (next.length >= 2) {
      await rebuildRoadPath(next);
    }

    // Automatically update the stop name to match the new place at the dragged coordinates
    const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
    if (resolved?.shortName) {
      dirtyRef.current = true;
      setAutoSyncLabel('Saving live...');
      setWaypoints((prev) =>
        prev.map((wp, i) =>
          (targetId ? wp.id === targetId : i === idx)
            ? { ...wp, name: resolved.shortName }
            : wp
        )
      );
      onNotice?.(`Moved stop to "${resolved.shortName}" (${coords.lat}, ${coords.lng}).`);
    }
  };

  const updateWaypointField = (idx, field, value) => {
    dirtyRef.current = true;
    setAutoSyncLabel('Saving live...');
    setWaypoints((prev) =>
      prev.map((wp, i) => (i === idx ? { ...wp, [field]: value } : wp))
    );
  };

  const handleSaveRoute = async () => {
    if (!selectedEventId) return;
    if (waypoints.length < 2) {
      onNotice?.('Please add at least 2 points (Start and Destination/Checkpoint) on the map.');
      return;
    }

    setSaving(true);
    try {
      let pathToSave = routePath;
      let distanceToSave = routeDistanceKm;
      if (!pathToSave || pathToSave.length < 2) {
        const res = await rebuildRoadPath(waypoints);
        pathToSave = res.routePath;
        distanceToSave = res.distanceKm;
      } else {
        distanceToSave = routeDistanceKm || computeTotalPathKm(pathToSave);
      }

      const saved = await saveEventRoute(selectedEventId, {
        routeEnabled,
        routeName: routeName || selectedEvent?.title || '',
        routeTotalDays: totalDays,
        routeWaypoints: waypoints,
        routePath: pathToSave,
        routeDistanceKm: distanceToSave,
      });

      onRouteSaved?.(selectedEventId, saved);
      onNotice?.(
        'Event route saved with Start, Checkpoints, Food & Night Stay pins! Public map is live.'
      );
    } catch (err) {
      onNotice?.(err?.message || 'Could not save event route.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveTracker = async (tracker) => {
    if (!selectedEventId || !tracker?.id) return;
    try {
      await deleteLiveTracker(selectedEventId, tracker.id);
    } catch (err) {
      onNotice?.(err?.message || 'Failed to remove walker pin.');
    }
  };

  return (
    <div className="admin-panel-card admin-route-panel">
      {/* Event Picker & Route Actions Toolbar */}
      <div className="excel-toolbar-stack">
        <div className="excel-toolbar-row">
          <label className="toolbar-select">
            <span>Event:</span>
            <select
              value={selectedEventId}
              onChange={(e) => onSelectEvent?.(e.target.value)}
            >
              {events.length === 0 ? (
                <option value="">No events created in Firestore yet</option>
              ) : (
                events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="field-group" style={{ flex: 1, minWidth: '200px' }}>
            <input
              type="text"
              placeholder="Route Title (e.g., Bengaluru → Tirumala Padayatra)"
              value={routeName}
              onChange={(e) => {
                dirtyRef.current = true;
                setAutoSyncLabel('Saving live...');
                setRouteName(e.target.value);
              }}
            />
          </label>

          <label className="checkbox-inline" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={routeEnabled}
              onChange={(e) => {
                dirtyRef.current = true;
                setAutoSyncLabel('Saving live...');
                setRouteEnabled(e.target.checked);
              }}
            />
            <span>Show Route Live on Website</span>
          </label>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={saving || calculatingPath || !selectedEventId}
            onClick={handleSaveRoute}
          >
            <Save size={15} /> {saving ? 'Saving Route...' : 'Save Event Route'}
          </button>
        </div>

        <div className="excel-toolbar-subrow">
          <span className="excel-row-count">
            {googleActive
              ? 'Official Google Maps & Google Places active — type any temple, hall, or landmark.'
              : 'Type any temple, choultry, or area name, paste a Google Maps link, or click anywhere on the map.'}
          </span>
          <span className="excel-row-count">
            <span className="route-sync-pill">{autoSyncLabel}</span> • Stops:{' '}
            <strong>{waypoints.length}</strong> • Distance:{' '}
            <strong>{routeDistanceKm || 0} km</strong> • Walking Live:{' '}
            <strong>{liveTrackers.length}</strong>
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="empty-events-box">
          <p>
            {loadingEvents
              ? 'Loading event and saved route checkpoints...'
              : 'Create an event first under Create & Manage Events to configure its route map.'}
          </p>
        </div>
      ) : (
        <div className="admin-route-split">
          {/* Left Side: Pin Type Picker + Instant Place Autocomplete + Interactive Map */}
          <div className="admin-route-map-col">
            <div className="stop-type-selector-bar">
              <span className="stop-type-label">Padayatra Day:</span>
              <div className="stop-type-pills">
                {dayNumbers.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`stop-type-pill type-day ${activeDay === d ? 'is-active' : ''}`}
                    onClick={() => setActiveDay(d)}
                  >
                    <span>Day {d}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className="stop-type-pill type-add-day"
                  onClick={handleAddDay}
                >
                  <Plus size={13} />
                  <span>Add Day</span>
                </button>
              </div>
            </div>

            <div className="stop-type-selector-bar">
              <span className="stop-type-label">Pin Type (Day {activeDay}):</span>
              <div className="stop-type-pills">
                {STOP_TYPE_OPTIONS.map((opt) => {
                  const IconComp = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`stop-type-pill type-${opt.value} ${
                        nextStopType === opt.value ? 'is-active' : ''
                      }`}
                      onClick={() => setNextStopType(opt.value)}
                    >
                      <IconComp size={13} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`stop-type-pill ${pinsLocked ? 'type-lock-on' : 'type-lock-off is-active'}`}
                  onClick={() => setPinsLocked((prev) => !prev)}
                  title={
                    pinsLocked
                      ? 'Pins are locked so panning never moves them. Click to unlock and drag.'
                      : 'Pins unlocked — dragging a pin moves it and updates its place name.'
                  }
                >
                  {pinsLocked ? <Lock size={13} /> : <Unlock size={13} />}
                  <span>{pinsLocked ? 'Pins Locked' : 'Drag Unlocked'}</span>
                </button>
                <button
                  type="button"
                  className={`stop-type-pill ${mapClickToAdd ? 'type-lock-off is-active' : ''}`}
                  onClick={() => setMapClickToAdd((prev) => !prev)}
                  title="Enable clicking empty map to drop a pin; turn off for safe panning"
                >
                  <MapPin size={13} />
                  <span>{mapClickToAdd ? 'Map Tap Adds Pin: ON' : 'Safe Pan Mode'}</span>
                </button>
              </div>
            </div>

            <div className="route-search-box">
              <form className="toolbar-search-form" onSubmit={handlePlaceSearchSubmit}>
                <div className="toolbar-search">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Type 2+ letters (Peenya, Hesaraghatta, Tirupati...) or paste Google Maps link..."
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-outline btn-sm"
                  disabled={searchingPlaces}
                >
                  {searchingPlaces ? 'Searching...' : 'Find Place'}
                </button>
              </form>

              {visiblePlaceResults.length > 0 && (
                <div className="route-search-results">
                  {visiblePlaceResults.map((place) => (
                    <button
                      key={place.placeId}
                      type="button"
                      className="route-search-result-btn"
                      onClick={() => handleSelectSearchPlace(place)}
                    >
                      <Plus size={14} />
                      <span>{place.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <p className="route-search-hint">
                {searchingPlaces
                  ? 'Searching places...'
                  : placeQuery.trim().length >= 3 && visiblePlaceResults.length === 0
                    ? 'Tip: Paste any Google Maps link (maps.app.goo.gl) or type an area name like Peenya, Hesaraghatta, Tirupati.'
                    : mapClickToAdd
                      ? 'Map Tap ON: clicking any spot on the map drops a pin and auto-fills its place name.'
                      : 'Tip: Search or paste a Google Maps link above to add exact pins (turn on "Safe Pan Mode → Map Tap Adds Pin" only if you want to drop pins by clicking).'}
              </p>
            </div>

            <div className="route-map-frame">
              <RouteMapView
                waypoints={waypoints}
                routePath={routePath}
                trackers={liveTrackers}
                editable={mapClickToAdd}
                draggablePins={!pinsLocked}
                onMapClick={(coords) => {
                  if (!mapClickToAdd) return;
                  handleAddWaypoint({
                    name: defaultStopNameForType(nextStopType, waypoints.length + 1),
                    lat: coords.lat,
                    lng: coords.lng,
                    stopType: nextStopType,
                    autoResolveName: true,
                  });
                }}
                onWaypointDrag={handleWaypointDrag}
                focusTarget={focusTarget}
                fitTrigger={fitTrigger}
                height="470px"
              />
              <button
                type="button"
                className="map-fit-btn"
                onClick={() => setFitTrigger((n) => n + 1)}
                title="Fit entire route on map"
              >
                <LocateFixed size={15} /> Fit Route
              </button>
            </div>
          </div>

          {/* Right Side: Waypoints Order & Type Editor + Live Walkers */}
          <div className="admin-route-side-col">
            <div className="route-side-card">
              <div className="section-row-between">
                <h4>
                  <Route size={16} /> Route Checkpoints ({waypoints.length})
                </h4>
                {waypoints.length >= 2 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={calculatingPath}
                    onClick={() => rebuildRoadPath(waypoints)}
                  >
                    <Navigation size={13} />{' '}
                    {calculatingPath ? 'Snapping...' : 'Snap to Roads'}
                  </button>
                )}
              </div>

              {waypoints.length === 0 ? (
                <p className="muted-hint">
                  No stops added yet. Choose Day 1 (or + Add Day), pick Start / Checkpoint /
                  Breakfast Point / Lunch Point / Halting Point / End, and search or click on the
                  map.
                </p>
              ) : (
                <>
                  {dayNumbers.length > 1 && (
                    <div className="route-day-filter-bar">
                      <button
                        type="button"
                        className={`route-day-chip ${dayListFilter === 'all' ? 'is-active' : ''}`}
                        onClick={() => setDayListFilter('all')}
                      >
                        All Days ({waypoints.length})
                      </button>
                      {dayNumbers.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`route-day-chip ${
                            Number(dayListFilter) === d ? 'is-active' : ''
                          }`}
                          onClick={() => setDayListFilter(d)}
                        >
                          Day {d} ({waypoints.filter((w) => getWaypointDay(w) === d).length})
                        </button>
                      ))}
                    </div>
                  )}

                  <ol className="route-waypoints-editor">
                    {visibleCheckpointEntries.map(({ wp, idx, day }) => {
                      const resolvedType = inferWaypointType(wp, idx, waypoints.length);
                      return (
                        <li key={wp.id || idx} className="route-wp-item is-detailed">
                          <div className="route-wp-top-row">
                            <span className={`route-wp-badge is-${resolvedType}`} title={`Day ${day}`}>
                              {resolvedType === 'start'
                                ? 'S'
                                : resolvedType === 'end'
                                  ? 'E'
                                  : resolvedType === 'breakfast'
                                    ? 'B'
                                    : resolvedType === 'food'
                                      ? 'L'
                                      : resolvedType === 'stay'
                                        ? 'H'
                                        : idx + 1}
                            </span>
                            <input
                              type="text"
                              className="route-wp-name-input"
                              value={wp.name}
                              onChange={(e) => updateWaypointField(idx, 'name', e.target.value)}
                              placeholder="Stop name"
                            />
                            <div className="route-wp-btns">
                              <button
                                type="button"
                                title="Focus on map"
                                onClick={() =>
                                  setFocusTarget({ lat: wp.lat, lng: wp.lng, ts: Date.now() })
                                }
                              >
                                <MapPin size={13} />
                              </button>
                              <button
                                type="button"
                                title="Move earlier"
                                disabled={idx === 0}
                                onClick={() => handleMoveWaypoint(idx, -1)}
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                title="Move later"
                                disabled={idx === waypoints.length - 1}
                                onClick={() => handleMoveWaypoint(idx, 1)}
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                title="Remove stop"
                                className="is-danger"
                                onClick={() => handleRemoveWaypoint(idx)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="route-wp-sub-row">
                            <select
                              className="route-wp-day-select"
                              aria-label="Day number"
                              value={day}
                              onChange={(e) =>
                                updateWaypointField(
                                  idx,
                                  'dayNumber',
                                  Math.max(1, parseInt(e.target.value, 10) || 1)
                                )
                              }
                            >
                              {dayNumbers.map((d) => (
                                <option key={d} value={d}>
                                  Day {d}
                                </option>
                              ))}
                            </select>
                            <select
                              className={`route-wp-type-select is-${resolvedType}`}
                              value={resolvedType}
                              onChange={(e) =>
                                updateWaypointField(idx, 'stopType', e.target.value)
                              }
                            >
                              {STOP_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              className="route-wp-note-input"
                              value={wp.note || ''}
                              onChange={(e) => updateWaypointField(idx, 'note', e.target.value)}
                              placeholder={
                                resolvedType === 'breakfast'
                                  ? 'Breakfast timing / Prasadam note...'
                                  : resolvedType === 'food'
                                    ? 'Lunch timing / Prasadam note...'
                                    : resolvedType === 'stay'
                                      ? 'Halting place / Night stay note...'
                                      : 'Optional timing or note...'
                              }
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
            </div>

            <div className="route-side-card">
              <h4>
                <Users size={16} /> Live Walking Padayatris ({liveTrackers.length})
              </h4>
              {liveTrackers.length === 0 ? (
                <p className="muted-hint">
                  No participants sharing live location for this event yet.
                </p>
              ) : (
                <div className="live-trackers-mini-list">
                  {liveTrackers.map((tr) => (
                    <div key={tr.id} className="live-tracker-chip-row">
                      <button
                        type="button"
                        className="live-tracker-focus-btn"
                        onClick={() =>
                          setFocusTarget({ lat: tr.lat, lng: tr.lng, ts: Date.now() })
                        }
                      >
                        <strong>{tr.name}</strong>
                        <span>
                          {tr.progressPct || 0}% • {formatTrackerAgo(tr.updatedAtMs)}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="icon-remove-btn"
                        title="Remove from live map"
                        onClick={() => handleRemoveTracker(tr)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
