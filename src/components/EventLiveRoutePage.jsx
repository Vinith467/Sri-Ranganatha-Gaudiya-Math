import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Coffee,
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
  Sun,
  Users,
  Utensils,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { useLiveTracker } from '../context/useLiveTracker';
import { UI_TRANSLATIONS } from '../data/translations';
import {
  computeTotalPathKm,
  enrichTrackersWithProgress,
  formatTrackerAgo,
  getRouteDayNumbers,
  getWaypointDay,
  inferWaypointType,
} from '../lib/routeHelpers';
import {
  subscribeEventDoc,
  subscribeEventLiveTrackers,
} from '../services/eventService';
import { RouteMapView } from './RouteMapView';

export function EventLiveRoutePage({ event, onBack }) {
  const { lang, toggleLang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].routeTracker;
  const {
    identity,
    participantName,
    setParticipantName,
    activeEventId,
    isSharing: contextIsSharing,
    requestingGps,
    gpsError: rawGpsError,
    setGpsError,
    wakeLockActive,
    acquireWakeLock,
    releaseWakeLock,
    lastFixTarget,
    lastGpsAccuracy,
    refreshGpsNow,
    startSharing,
    stopSharing,
    syncRouteGeometry,
    tryResumeForEvent,
  } = useLiveTracker();

  const isSharing = contextIsSharing && activeEventId === event?.id;

  const [liveEvent, setLiveEvent] = useState(event);
  const [rawTrackers, setRawTrackers] = useState([]);
  const [dismissedPrompt, setDismissedPrompt] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [selectedDayTab, setSelectedDayTab] = useState('all');
  const [followSelf, setFollowSelf] = useState(false);

  const showJoinPrompt = !isSharing && !dismissedPrompt;

  const gpsError = useMemo(() => {
    if (!rawGpsError) return '';
    if (rawGpsError === 'NAME_REQUIRED') return t.nameRequired;
    if (rawGpsError === 'GEO_UNSUPPORTED') return t.geoUnsupported;
    if (rawGpsError === 'PERMISSION_DENIED') return t.permissionDenied;
    if (rawGpsError === 'GEO_UNAVAILABLE') return t.geoUnavailable;
    if (rawGpsError === 'LIVE_RULES_DENIED') return t.rulesNotice;
    return rawGpsError;
  }, [rawGpsError, t]);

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
    syncRouteGeometry(event?.id, routePath, waypoints);
  }, [event?.id, routePath, waypoints, syncRouteGeometry]);

  // Subscribe to event route updates + all live trackers in real-time
  useEffect(() => {
    if (!event?.id) return () => {};
    const unsubEvent = subscribeEventDoc(event.id, (updated) => {
      setLiveEvent((prev) => ({ ...prev, ...updated }));
    });
    const unsubTrackers = subscribeEventLiveTrackers(
      event.id,
      (rows) => setRawTrackers(rows),
      (err) => {
        if (err?.code === 'permission-denied') {
          setGpsError('LIVE_RULES_DENIED');
        }
      }
    );
    return () => {
      unsubEvent();
      unsubTrackers();
    };
  }, [event?.id, setGpsError]);

  // Auto-resume silently if user left an active live sharing session & permission is still granted
  useEffect(() => {
    if (!event?.id) return;
    tryResumeForEvent({
      eventId: event.id,
      eventTitle: liveEvent.routeName || eventTitle,
      routePath,
      waypoints,
    });
  }, [event?.id, liveEvent.routeName, eventTitle, routePath, waypoints, tryResumeForEvent]);

  const trackers = useMemo(
    () =>
      enrichTrackersWithProgress(rawTrackers, routePath, waypoints).sort(
        (a, b) => (Number(b.coveredKm) || 0) - (Number(a.coveredKm) || 0)
      ),
    [rawTrackers, routePath, waypoints]
  );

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
    setFollowSelf(true);
    setFocusTarget(null);
    startSharing({
      eventId: event.id,
      eventTitle: liveEvent.routeName || eventTitle,
      name: participantName,
      routePath,
      waypoints,
    });
  };

  const handleStopSharing = async () => {
    setFollowSelf(false);
    await stopSharing();
  };

  const routeReady = waypoints.length >= 2 || routePath.length >= 2;
  const totalDistKm =
    Number(liveEvent.routeDistanceKm) || computeTotalPathKm(routePath.length >= 2 ? routePath : waypoints);
  const effectiveFocusTarget = useMemo(() => {
    if (followSelf && isSharing && lastFixTarget) return lastFixTarget;
    if (focusTarget) return focusTarget;
    if (lastFixTarget && waypoints.length < 2 && routePath.length < 2) return lastFixTarget;
    return null;
  }, [followSelf, isSharing, focusTarget, lastFixTarget, waypoints.length, routePath.length]);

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
                onClick={() => setDismissedPrompt(false)}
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
                  onClick={() => setDismissedPrompt(true)}
                >
                  {t.watchOnlyBtn}
                </button>
              </div>
              <p className="live-mobile-note">{t.bgGpsNotice}</p>
            </form>
          )}

          {isSharing && (
            <div className="live-sharing-status-bar">
              <div className="live-pulse-indicator">
                <span className="live-dot" />
                <span>
                  {t.sharingActiveAs} <strong>{participantName}</strong>
                  {selfTracker && routeReady
                    ? ` • ${selfTracker.progressPct || 0}% (${selfTracker.coveredKm || 0}/${totalDistKm || selfTracker.totalKm || 0} km)`
                    : ''}
                  {lastGpsAccuracy ? ` • GPS ±${lastGpsAccuracy}m` : ''}
                </span>
              </div>
              <div className="admin-row-btns">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={refreshGpsNow}
                  title="Force immediate GPS refresh"
                >
                  <LocateFixed size={12} /> {t.findMeBtn}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${wakeLockActive ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => (wakeLockActive ? releaseWakeLock() : acquireWakeLock())}
                  title={t.bgGpsNotice}
                >
                  <Sun size={12} /> {wakeLockActive ? t.screenKeptOn : t.keepScreenOn}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleStopSharing}
                >
                  <Square size={12} /> {t.stopSharing}
                </button>
              </div>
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
                      {leadTracker.progressPct || 0}%
                      {totalDistKm > 0 ? ` (${leadTracker.coveredKm || 0} / ${totalDistKm} km)` : ''}{' '}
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
                  focusTarget={effectiveFocusTarget}
                  fitTrigger={fitTrigger}
                  height="500px"
                />
                <div className="live-map-floating-btns">
                  {selfTracker && (
                    <button
                      type="button"
                      className={`map-fit-btn ${followSelf ? 'is-following' : ''}`}
                      onClick={() => {
                        const nextFollow = !followSelf;
                        setFollowSelf(nextFollow);
                        setFocusTarget({
                          lat: selfTracker.lat,
                          lng: selfTracker.lng,
                          zoom: 16,
                          ts: Date.now(),
                        });
                      }}
                    >
                      <Navigation size={14} />{' '}
                      {followSelf ? 'Following Live' : t.findMeBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    className="map-fit-btn"
                    onClick={() => {
                      setFollowSelf(false);
                      setFitTrigger((n) => n + 1);
                    }}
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
                <span className="legend-chip is-breakfast">
                  <Coffee size={12} /> {t.breakfastPointLabel}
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
                          onClick={() => {
                            setFollowSelf(isSelf);
                            setFocusTarget({
                              lat: tr.lat,
                              lng: tr.lng,
                              zoom: 16,
                              ts: Date.now(),
                            });
                          }}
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
                              {routeReady && totalDistKm > 0 && (
                                <span>• {tr.coveredKm || 0} km</span>
                              )}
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
                              ) : stopType === 'breakfast' ? (
                                <Coffee size={12} />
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
                                {stopType === 'breakfast' && (
                                  <em className="stop-mini-tag is-breakfast">
                                    {t.breakfastPointLabel}
                                  </em>
                                )}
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
