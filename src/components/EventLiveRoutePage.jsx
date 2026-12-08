import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Flag,
  Footprints,
  Languages,
  LocateFixed,
  MapPin,
  Moon,
  Navigation,
  Radio,
  Route,
  Square,
  Users,
  Utensils,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import {
  computeRouteProgress,
  formatTrackerAgo,
  getRouteDayNumbers,
  getStoredTrackerIdentity,
  getWaypointDay,
  haversineDistanceKm,
  inferWaypointType,
  saveStoredTrackerName,
} from '../lib/routeHelpers';
import {
  stopLiveTracker,
  subscribeEventDoc,
  subscribeEventLiveTrackers,
  upsertLiveTracker,
} from '../services/eventService';
import { RouteMapView } from './RouteMapView';

export function EventLiveRoutePage({ event, onBack }) {
  const { lang, toggleLang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].routeTracker;

  const [liveEvent, setLiveEvent] = useState(event);
  const [trackers, setTrackers] = useState([]);
  const [identity] = useState(() => getStoredTrackerIdentity());
  const [participantName, setParticipantName] = useState(() => identity.name);
  const [showJoinPrompt, setShowJoinPrompt] = useState(true);

  const [isSharing, setIsSharing] = useState(false);
  const [requestingGps, setRequestingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [focusTarget, setFocusTarget] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [selectedDayTab, setSelectedDayTab] = useState('all');

  const watchIdRef = useRef(null);
  const lastPushRef = useRef({ time: 0, lat: null, lng: null });
  const latestRouteRef = useRef({ routePath: [], waypoints: [] });

  const eventTitle = lang === 'kn' && liveEvent.titleKn ? liveEvent.titleKn : liveEvent.title;
  const waypoints = useMemo(
    () => (Array.isArray(liveEvent.routeWaypoints) ? liveEvent.routeWaypoints : []),
    [liveEvent.routeWaypoints]
  );
  const routePath = useMemo(
    () => (Array.isArray(liveEvent.routePath) ? liveEvent.routePath : []),
    [liveEvent.routePath]
  );

  useEffect(() => {
    latestRouteRef.current = { routePath, waypoints };
  }, [routePath, waypoints]);

  // Subscribe to event route updates + all live trackers in real-time
  useEffect(() => {
    if (!event?.id) return () => {};
    const unsubEvent = subscribeEventDoc(event.id, (updated) => {
      setLiveEvent((prev) => ({ ...prev, ...updated }));
    });
    const unsubTrackers = subscribeEventLiveTrackers(
      event.id,
      (rows) => setTrackers(rows),
      (err) => {
        if (err?.code === 'permission-denied') {
          setGpsError(t.rulesNotice);
        }
      }
    );
    return () => {
      unsubEvent();
      unsubTrackers();
    };
  }, [event?.id, t.rulesNotice]);

  // Stop geolocation watch cleanly on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const selfTracker = useMemo(
    () => trackers.find((tr) => (tr.id || tr.trackerId) === identity.trackerId) || null,
    [trackers, identity.trackerId]
  );

  const dayNumbers = useMemo(
    () => getRouteDayNumbers(waypoints, liveEvent.routeTotalDays || 1),
    [waypoints, liveEvent.routeTotalDays]
  );

  const visibleStopsEntries = useMemo(() => {
    return waypoints
      .map((wp, idx) => ({ wp, idx, day: getWaypointDay(wp) }))
      .filter((entry) => selectedDayTab === 'all' || entry.day === Number(selectedDayTab));
  }, [waypoints, selectedDayTab]);

  const leadTracker = useMemo(() => {
    if (selfTracker) return selfTracker;
    return trackers[0] || null;
  }, [selfTracker, trackers]);

  const startLiveSharing = (e) => {
    if (e) e.preventDefault();
    const cleanName = participantName.trim();
    if (!cleanName) {
      setGpsError(t.nameRequired);
      return;
    }
    if (!navigator.geolocation) {
      setGpsError(t.geoUnsupported);
      return;
    }

    setGpsError('');
    setRequestingGps(true);
    saveStoredTrackerName(cleanName);

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    let firstFix = true;

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        setRequestingGps(false);
        setIsSharing(true);
        setShowJoinPrompt(false);

        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const now = Date.now();
        const prev = lastPushRef.current;
        const movedKm =
          prev.lat !== null && prev.lng !== null
            ? haversineDistanceKm({ lat: prev.lat, lng: prev.lng }, { lat, lng })
            : 999;

        // Throttle Firestore updates: push immediately on first fix, or every 4s / > 8m move
        if (!firstFix && now - prev.time < 4000 && movedKm < 0.008) {
          return;
        }

        lastPushRef.current = { time: now, lat, lng };

        const { routePath: curPath, waypoints: curWps } = latestRouteRef.current;

        if (firstFix) {
          if (curWps.length < 2 && curPath.length < 2) {
            setFocusTarget({ lat, lng, ts: now });
          }
          firstFix = false;
        }
        const progress = computeRouteProgress(lat, lng, curPath, curWps);
        const speedKmh =
          Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0
            ? pos.coords.speed * 3.6
            : 0;

        try {
          await upsertLiveTracker(event.id, identity.trackerId, {
            name: cleanName,
            lat,
            lng,
            accuracy: pos.coords.accuracy,
            speedKmh,
            progressPct: progress.progressPct,
            coveredKm: progress.coveredKm,
            remainingKm: progress.remainingKm,
            nextStopName: progress.nextStopName,
          });
        } catch (err) {
          setGpsError(
            err?.code === 'permission-denied'
              ? t.rulesNotice
              : err?.message || 'Unable to sync live location.'
          );
        }
      },
      (geoErr) => {
        setRequestingGps(false);
        setIsSharing(false);
        if (geoErr?.code === 1) {
          setGpsError(t.permissionDenied);
        } else {
          setGpsError(t.geoUnavailable);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );
  };

  const handleStopSharing = async () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsSharing(false);
    setRequestingGps(false);
    try {
      await stopLiveTracker(event.id, identity.trackerId);
    } catch {
      // Ignore cleanup failures
    }
  };

  const routeReady = waypoints.length >= 2 || routePath.length >= 2;
  const totalDistKm = Number(liveEvent.routeDistanceKm) || 0;

  return (
    <div className="reg-page-shell live-route-page">
      {/* Top Sticky Bar */}
      <header className="reg-topbar">
        <div className="container reg-topbar-inner">
          <div className="reg-brand-left">
            <button type="button" className="btn btn-outline btn-sm" onClick={onBack}>
              <ArrowLeft size={15} /> {t.backToEvents}
            </button>
            <div className="reg-brand-title">
              <img
                src="/images/logo.png"
                alt="Sri Ranganatha Gaudiya Mutt"
                className="brand-logo-img brand-logo-sm"
              />
              <div>
                <span className="admin-brand-kicker">
                  <Radio size={11} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  {t.kicker}
                </span>
                <h1>{liveEvent.routeName || eventTitle}</h1>
              </div>
            </div>
          </div>

          <div className="live-topbar-right">
            {isSharing ? (
              <button
                type="button"
                className="btn btn-outline btn-sm live-stop-btn"
                onClick={handleStopSharing}
              >
                <Square size={13} /> {t.stopSharing}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowJoinPrompt(true)}
              >
                <Navigation size={14} /> {t.joinLiveBtn}
              </button>
            )}
            <button
              type="button"
              className="lang-toggle-btn"
              onClick={toggleLang}
              aria-label="Toggle language between English and Kannada"
            >
              <Languages size={16} />
              <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="live-route-main">
        <div className="container live-route-container">
          {/* Name + Location Access Banner (Ola/Uber Check-in Card) */}
          {showJoinPrompt && !isSharing && (
            <form className="live-checkin-card" onSubmit={startLiveSharing}>
              <div className="live-checkin-copy">
                <span className="reg-step-pill">{t.liveBadge}</span>
                <h2>{t.joinHeading}</h2>
                <p>{t.joinLead}</p>
              </div>
              <div className="live-checkin-controls">
                <input
                  type="text"
                  required
                  placeholder={t.namePlaceholder}
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={requestingGps}
                >
                  <Navigation size={16} />{' '}
                  {requestingGps ? t.locating : t.allowAndShareBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowJoinPrompt(false)}
                >
                  {t.watchOnlyBtn}
                </button>
              </div>
            </form>
          )}

          {isSharing && (
            <div className="live-sharing-status-bar">
              <div className="live-pulse-indicator">
                <span className="live-dot" />
                <span>
                  {t.sharingActiveAs} <strong>{participantName}</strong>
                  {selfTracker && routeReady
                    ? ` • ${selfTracker.progressPct || 0}% (${selfTracker.remainingKm || 0} km ${t.leftLabel})`
                    : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleStopSharing}
              >
                <Square size={12} /> {t.stopSharing}
              </button>
            </div>
          )}

          {gpsError && (
            <div className="form-alert-error" role="alert">
              <AlertCircle size={18} />
              <span>{gpsError}</span>
            </div>
          )}

          {/* Ola/Uber Style Route Progress Strip */}
          {routeReady && (
            <div className="route-progress-banner">
              <div className="route-progress-top">
                <div className="route-endpoints">
                  <span className="route-point-pill is-start">
                    <MapPin size={13} /> {waypoints[0]?.name || t.startLabel}
                  </span>
                  <span className="route-arrow">→</span>
                  <span className="route-point-pill is-end">
                    <MapPin size={13} />{' '}
                    {waypoints[waypoints.length - 1]?.name || t.goalLabel}
                  </span>
                </div>
                <div className="route-stats-chips">
                  {totalDistKm > 0 && (
                    <span className="route-stat-chip">
                      <Route size={13} /> {totalDistKm} km
                    </span>
                  )}
                  <span className="route-stat-chip is-live">
                    <Users size={13} /> {trackers.length} {t.walkingLiveLabel}
                  </span>
                </div>
              </div>

              {leadTracker && (
                <div className="route-meter-wrap">
                  <div className="route-meter-labels">
                    <span>
                      <Footprints size={14} />{' '}
                      {selfTracker ? t.yourProgress : `${leadTracker.name} (${t.leadWalker})`}
                    </span>
                    <strong>
                      {leadTracker.progressPct || 0}%{' '}
                      {leadTracker.nextStopName ? `• ${t.nearLabel} ${leadTracker.nextStopName}` : ''}
                    </strong>
                  </div>
                  <div className="route-meter-track">
                    <div
                      className="route-meter-fill"
                      style={{ width: `${Math.max(4, leadTracker.progressPct || 0)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Main Interactive Map + Live Participants Sidebar */}
          <div className="live-map-layout">
            <div style={{ display: 'grid', gap: '0.65rem' }}>
              <div className="live-map-stage">
                {!routeReady && trackers.length === 0 && (
                  <div className="live-no-route-overlay">
                    <p>{t.noRouteConfigured}</p>
                  </div>
                )}
                <RouteMapView
                  waypoints={waypoints}
                  routePath={routePath}
                  trackers={trackers}
                  selfTrackerId={identity.trackerId}
                  focusTarget={focusTarget}
                  fitTrigger={fitTrigger}
                  height="500px"
                />
                <div className="live-map-floating-btns">
                  {selfTracker && (
                    <button
                      type="button"
                      className="map-fit-btn"
                      onClick={() =>
                        setFocusTarget({
                          lat: selfTracker.lat,
                          lng: selfTracker.lng,
                          ts: Date.now(),
                        })
                      }
                    >
                      <Navigation size={14} /> {t.findMeBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    className="map-fit-btn"
                    onClick={() => setFitTrigger((n) => n + 1)}
                  >
                    <LocateFixed size={14} /> {t.fitRouteBtn}
                  </button>
                </div>
              </div>

              <div className="route-map-legend" aria-label="Route Legend">
                <span className="legend-chip is-start">
                  <Flag size={12} /> {t.startLabel}
                </span>
                <span className="legend-chip is-checkpoint">
                  <MapPin size={12} /> {t.checkpointLabel}
                </span>
                <span className="legend-chip is-food">
                  <Utensils size={12} /> {t.foodPointLabel}
                </span>
                <span className="legend-chip is-stay">
                  <Moon size={12} /> {t.nightStayLabel}
                </span>
                <span className="legend-chip is-end">
                  <Flag size={12} /> {t.goalLabel}
                </span>
                <span className="legend-chip is-walker">
                  <Footprints size={12} /> {t.legendWalker}
                </span>
              </div>
            </div>

            <aside className="live-participants-panel">
              <div className="live-panel-head">
                <h3>
                  <Users size={16} /> {t.liveParticipantsTitle} ({trackers.length})
                </h3>
                <p>{t.liveParticipantsHint}</p>
              </div>

              {trackers.length === 0 ? (
                <div className="empty-events-box" style={{ padding: '1.2rem' }}>
                  <p>{t.noActiveWalkers}</p>
                </div>
              ) : (
                <ul className="live-walkers-list">
                  {trackers.map((tr) => {
                    const isSelf = (tr.id || tr.trackerId) === identity.trackerId;
                    return (
                      <li key={tr.id || tr.trackerId}>
                        <button
                          type="button"
                          className={`live-walker-card ${isSelf ? 'is-self' : ''}`}
                          onClick={() =>
                            setFocusTarget({ lat: tr.lat, lng: tr.lng, ts: Date.now() })
                          }
                        >
                          <div className="live-walker-avatar-badge" aria-hidden="true">
                            <Footprints size={16} />
                          </div>
                          <div className="live-walker-info">
                            <div className="live-walker-top">
                              <strong>
                                {tr.name} {isSelf ? `(${t.youTag})` : ''}
                              </strong>
                              <span className="live-walker-pct">
                                {Number(tr.progressPct) || 0}%
                              </span>
                            </div>
                            <div className="live-walker-meta">
                              <span>{formatTrackerAgo(tr.updatedAtMs, lang)}</span>
                              {tr.nextStopName && <span>• {tr.nextStopName}</span>}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {waypoints.length > 0 && (
                <div className="live-stops-timeline">
                  <h4>{t.routeStopsTitle}</h4>
                  {dayNumbers.length > 1 && (
                    <div className="route-day-filter-bar">
                      <button
                        type="button"
                        className={`route-day-chip ${selectedDayTab === 'all' ? 'is-active' : ''}`}
                        onClick={() => setSelectedDayTab('all')}
                      >
                        All Days ({waypoints.length})
                      </button>
                      {dayNumbers.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`route-day-chip ${
                            Number(selectedDayTab) === d ? 'is-active' : ''
                          }`}
                          onClick={() => setSelectedDayTab(d)}
                        >
                          Day {d}
                        </button>
                      ))}
                    </div>
                  )}
                  <ol>
                    {visibleStopsEntries.map(({ wp, idx, day }) => {
                      const stopType = inferWaypointType(wp, idx, waypoints.length);
                      return (
                        <li key={wp.id || idx}>
                          <button
                            type="button"
                            onClick={() =>
                              setFocusTarget({ lat: wp.lat, lng: wp.lng, ts: Date.now() })
                            }
                          >
                            <span className={`route-wp-badge is-${stopType}`}>
                              {stopType === 'start' ? (
                                'S'
                              ) : stopType === 'end' ? (
                                'E'
                              ) : stopType === 'food' ? (
                                <Utensils size={12} />
                              ) : stopType === 'stay' ? (
                                <Moon size={12} />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="live-stop-text">
                              <span className="live-stop-name-row">
                                {dayNumbers.length > 1 && (
                                  <em className="stop-mini-tag is-day">Day {day}</em>
                                )}
                                <span>{wp.name}</span>
                                {stopType === 'food' && (
                                  <em className="stop-mini-tag is-food">{t.foodPointLabel}</em>
                                )}
                                {stopType === 'stay' && (
                                  <em className="stop-mini-tag is-stay">{t.nightStayLabel}</em>
                                )}
                              </span>
                              {wp.note && <small>{wp.note}</small>}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
