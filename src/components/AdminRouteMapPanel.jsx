import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Route,
  Save,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  computeTotalPathKm,
  fetchRoadRouteGeometry,
  formatTrackerAgo,
  searchPlacesNominatim,
} from '../lib/routeHelpers';
import {
  deleteLiveTracker,
  saveEventRoute,
  subscribeEventLiveTrackers,
} from '../services/eventService';
import { LeafletRouteMap } from './LeafletRouteMap';

export function AdminRouteMapPanel(props) {
  return <AdminRouteMapEditor key={props.selectedEventId || 'none'} {...props} />;
}

function AdminRouteMapEditor({
  events = [],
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
  const [saving, setSaving] = useState(false);
  const [calculatingPath, setCalculatingPath] = useState(false);

  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [liveTrackers, setLiveTrackers] = useState([]);

  // Subscribe to live Padayatris for the selected event
  useEffect(() => {
    if (!selectedEventId) return () => {};
    const unsub = subscribeEventLiveTrackers(
      selectedEventId,
      (rows) => setLiveTrackers(rows),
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

  const rebuildRoadPath = async (nextWaypoints) => {
    if (nextWaypoints.length < 2) {
      setRoutePath([]);
      setRouteDistanceKm(0);
      return { routePath: [], distanceKm: 0 };
    }
    setCalculatingPath(true);
    try {
      const result = await fetchRoadRouteGeometry(nextWaypoints);
      setRoutePath(result.routePath);
      setRouteDistanceKm(result.distanceKm);
      return result;
    } finally {
      setCalculatingPath(false);
    }
  };

  const handleAddWaypoint = async ({ name, lat, lng }) => {
    const nextStop = {
      id: `wp_${Date.now().toString(36)}`,
      name: name || `Checkpoint ${waypoints.length + 1}`,
      lat: Number(lat),
      lng: Number(lng),
    };
    const nextWaypoints = [...waypoints, nextStop];
    setWaypoints(nextWaypoints);
    setFocusTarget({ lat: nextStop.lat, lng: nextStop.lng, ts: Date.now() });
    if (nextWaypoints.length >= 2) {
      await rebuildRoadPath(nextWaypoints);
    }
  };

  const handlePlaceSearch = async (e) => {
    e.preventDefault();
    if (placeQuery.trim().length < 2) return;
    setSearchingPlaces(true);
    try {
      const results = await searchPlacesNominatim(placeQuery);
      setPlaceResults(results);
      if (results.length === 0) {
        onNotice?.('No matching places found. Try clicking directly on the map to add a stop.');
      }
    } catch {
      onNotice?.('Place search unavailable right now. Click directly on the map to place stops.');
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
    setWaypoints(copy);
    await rebuildRoadPath(copy);
  };

  const handleRemoveWaypoint = async (idx) => {
    const next = waypoints.filter((_, i) => i !== idx);
    setWaypoints(next);
    await rebuildRoadPath(next);
  };

  const handleRenameWaypoint = (idx, nextName) => {
    setWaypoints((prev) =>
      prev.map((wp, i) => (i === idx ? { ...wp, name: nextName } : wp))
    );
  };

  const handleSaveRoute = async () => {
    if (!selectedEventId) return;
    if (waypoints.length < 2) {
      onNotice?.('Please add at least 2 checkpoints (Start and Destination) on the map.');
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
        routeWaypoints: waypoints,
        routePath: pathToSave,
        routeDistanceKm: distanceToSave,
      });

      onRouteSaved?.(selectedEventId, saved);
      onNotice?.('Event route map saved! Public visitors can now see live Padayatra progress.');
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
              onChange={(e) => setRouteName(e.target.value)}
            />
          </label>

          <label className="checkbox-inline" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={routeEnabled}
              onChange={(e) => setRouteEnabled(e.target.checked)}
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
            Click anywhere on the map or search places below to add route stops in order (Start →
            Stops → Goal).
          </span>
          <span className="excel-row-count">
            Stops: <strong>{waypoints.length}</strong> • Distance:{' '}
            <strong>{routeDistanceKm || 0} km</strong> • Walking Live:{' '}
            <strong>{liveTrackers.length}</strong>
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="empty-events-box">
          <p>Create an event first under Create &amp; Manage Events to configure its route map.</p>
        </div>
      ) : (
        <div className="admin-route-split">
          {/* Left Side: Interactive Map + Place Search */}
          <div className="admin-route-map-col">
            <div className="route-search-box">
              <form className="toolbar-search-form" onSubmit={handlePlaceSearch}>
                <div className="toolbar-search">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search place to add stop (e.g., Hesaraghatta, Tirupati, Tirumala)..."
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

              {placeResults.length > 0 && (
                <div className="route-search-results">
                  {placeResults.map((place) => (
                    <button
                      key={place.placeId}
                      type="button"
                      className="route-search-result-btn"
                      onClick={() => {
                        handleAddWaypoint({
                          name: place.shortName,
                          lat: place.lat,
                          lng: place.lng,
                        });
                        setPlaceResults([]);
                        setPlaceQuery('');
                      }}
                    >
                      <Plus size={14} />
                      <span>{place.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="route-map-frame">
              <LeafletRouteMap
                waypoints={waypoints}
                routePath={routePath}
                trackers={liveTrackers}
                editable
                onMapClick={(coords) =>
                  handleAddWaypoint({
                    name:
                      waypoints.length === 0
                        ? 'Start Point'
                        : `Checkpoint ${waypoints.length + 1}`,
                    lat: coords.lat,
                    lng: coords.lng,
                  })
                }
                focusTarget={focusTarget}
                fitTrigger={fitTrigger}
                height="460px"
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

          {/* Right Side: Waypoints Order + Live Walkers Monitor */}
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
                  No checkpoints added yet. Click on the map or use Find Place to drop Start and
                  Destination stops.
                </p>
              ) : (
                <ol className="route-waypoints-editor">
                  {waypoints.map((wp, idx) => (
                    <li key={wp.id || idx} className="route-wp-item">
                      <span
                        className={`route-wp-badge ${
                          idx === 0
                            ? 'is-start'
                            : idx === waypoints.length - 1
                              ? 'is-end'
                              : ''
                        }`}
                      >
                        {idx === 0 ? 'S' : idx === waypoints.length - 1 ? 'E' : idx + 1}
                      </span>
                      <input
                        type="text"
                        className="route-wp-name-input"
                        value={wp.name}
                        onChange={(e) => handleRenameWaypoint(idx, e.target.value)}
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
                    </li>
                  ))}
                </ol>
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
