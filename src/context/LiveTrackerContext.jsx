import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeRouteProgress,
  getStoredTrackerIdentity,
  haversineDistanceKm,
  saveStoredTrackerName,
} from '../lib/routeHelpers';
import {
  stopLiveTracker,
  subscribeEventDoc,
  upsertLiveTracker,
} from '../services/eventService';
import { LiveTrackerContext } from './useLiveTracker';

const ACTIVE_SHARE_KEY = 'srgm_padayatra_active_share';

function readStoredActiveShare() {
  try {
    const raw = localStorage.getItem(ACTIVE_SHARE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.eventId && parsed?.name ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredActiveShare(payload) {
  try {
    if (!payload) localStorage.removeItem(ACTIVE_SHARE_KEY);
    else localStorage.setItem(ACTIVE_SHARE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

export function LiveTrackerProvider({ children }) {
  const [identity] = useState(() => getStoredTrackerIdentity());
  const [participantName, setParticipantName] = useState(() => identity.name || '');
  const [activeEventId, setActiveEventId] = useState('');
  const [activeEventTitle, setActiveEventTitle] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [requestingGps, setRequestingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastFixTarget, setLastFixTarget] = useState(null);
  const [lastGpsAccuracy, setLastGpsAccuracy] = useState(null);
  const [lastGpsAtMs, setLastGpsAtMs] = useState(0);

  const watchIdRef = useRef(null);
  const wakeLockRef = useRef(null);
  const lastPushRef = useRef({ time: 0, lat: null, lng: null });
  const activeMetaRef = useRef({ eventId: '', name: '', routePath: [], waypoints: [] });
  const isSharingRef = useRef(false);

  const syncRouteGeometry = useCallback((eventId, routePath, waypoints) => {
    if (activeMetaRef.current.eventId === eventId) {
      activeMetaRef.current.routePath = Array.isArray(routePath) ? routePath : [];
      activeMetaRef.current.waypoints = Array.isArray(waypoints) ? waypoints : [];
    }
  }, []);

  // Keep latest route geometry from Firestore even while browsing Home/Events
  useEffect(() => {
    if (!activeEventId || !isSharing) return () => {};
    const unsub = subscribeEventDoc(activeEventId, (updated) => {
      activeMetaRef.current.routePath = Array.isArray(updated?.routePath) ? updated.routePath : [];
      activeMetaRef.current.waypoints = Array.isArray(updated?.routeWaypoints)
        ? updated.routeWaypoints
        : [];
      if (updated?.routeName || updated?.title) {
        setActiveEventTitle(updated.routeName || updated.title);
      }
    });
    return () => unsub();
  }, [activeEventId, isSharing]);

  const releaseWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    setWakeLockActive(false);
    if (lock) {
      try {
        await lock.release();
      } catch {
        // Ignore already-released lock
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.wakeLock?.request) return false;
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      setWakeLockActive(true);
      lock.addEventListener('release', () => {
        if (wakeLockRef.current === lock) {
          wakeLockRef.current = null;
          setWakeLockActive(false);
        }
      });
      return true;
    } catch {
      setWakeLockActive(false);
      return false;
    }
  }, []);

  const pushPosition = useCallback(
    async (pos, forcePush = false) => {
      const meta = activeMetaRef.current;
      if (!meta.eventId || !meta.name) return;

      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const now = Date.now();
      const prev = lastPushRef.current;
      const elapsed = now - prev.time;
      const movedKm =
        prev.lat !== null && prev.lng !== null
          ? haversineDistanceKm({ lat: prev.lat, lng: prev.lng }, { lat, lng })
          : 999;

      // Push when moved >= 3m (after 3s), or every 12s as a live heartbeat, or on forced refresh
      if (!forcePush && !(movedKm >= 0.003 && elapsed >= 3000) && elapsed < 12000) {
        return;
      }

      lastPushRef.current = { time: now, lat, lng };
      if (Number.isFinite(Number(pos.coords.accuracy))) {
        setLastGpsAccuracy(Math.round(Number(pos.coords.accuracy)));
      }
      setLastGpsAtMs(now);
      if (forcePush) {
        setLastFixTarget({ lat, lng, ts: now });
      }

      const progress = computeRouteProgress(lat, lng, meta.routePath, meta.waypoints);
      const speedKmh =
        Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0 ? pos.coords.speed * 3.6 : 0;

      try {
        await upsertLiveTracker(meta.eventId, identity.trackerId, {
          name: meta.name,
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
            ? 'LIVE_RULES_DENIED'
            : err?.message || 'Unable to sync live location.'
        );
      }
    },
    [identity.trackerId]
  );

  const startSharing = useCallback(
    ({ eventId, eventTitle, name, routePath = [], waypoints = [], requestWakeLock = true }) => {
      const cleanName = String(name || participantName || '').trim();
      if (!cleanName) {
        setGpsError('NAME_REQUIRED');
        return;
      }
      if (!navigator.geolocation) {
        setGpsError('GEO_UNSUPPORTED');
        return;
      }

      setGpsError('');
      setRequestingGps(true);
      setParticipantName(cleanName);
      saveStoredTrackerName(cleanName);

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }

      activeMetaRef.current = {
        eventId,
        name: cleanName,
        routePath: Array.isArray(routePath) ? routePath : [],
        waypoints: Array.isArray(waypoints) ? waypoints : [],
      };
      setActiveEventId(eventId);
      setActiveEventTitle(eventTitle || 'Padayatra Live Route');
      lastPushRef.current = { time: 0, lat: null, lng: null };

      let firstFix = true;
      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          setRequestingGps(false);
          setIsSharing(true);
          isSharingRef.current = true;
          writeStoredActiveShare({ eventId, eventTitle, name: cleanName });

          if (firstFix) {
            firstFix = false;
            if (requestWakeLock) acquireWakeLock();
            await pushPosition(pos, true);
          } else {
            await pushPosition(pos, false);
          }
        },
        (geoErr) => {
          setRequestingGps(false);
          if (geoErr?.code === 1) {
            setIsSharing(false);
            isSharingRef.current = false;
            writeStoredActiveShare(null);
            setGpsError('PERMISSION_DENIED');
          } else if (!isSharingRef.current) {
            // Only surface unavailable error if we haven't acquired any fix yet; keep active sessions alive
            setGpsError('GEO_UNAVAILABLE');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 2000,
          timeout: 60000,
        }
      );
    },
    [participantName, acquireWakeLock, pushPosition]
  );

  const refreshGpsNow = useCallback(() => {
    if (!navigator.geolocation || !isSharingRef.current) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        pushPosition(pos, true);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }
    );
  }, [pushPosition]);

  // Periodic 10-second live GPS heartbeat alongside watchPosition so continuous movement stays fresh
  useEffect(() => {
    if (!isSharing || typeof navigator === 'undefined' || !navigator.geolocation) return () => {};
    const timer = setInterval(() => {
      if (!isSharingRef.current || document.visibilityState !== 'visible') return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          pushPosition(pos, false);
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
      );
    }, 10000);
    return () => clearInterval(timer);
  }, [isSharing, pushPosition]);

  const stopSharing = useCallback(async () => {
    const prevEventId = activeMetaRef.current.eventId || activeEventId;
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsSharing(false);
    isSharingRef.current = false;
    setRequestingGps(false);
    setActiveEventId('');
    writeStoredActiveShare(null);
    await releaseWakeLock();

    if (prevEventId) {
      try {
        await stopLiveTracker(prevEventId, identity.trackerId);
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [activeEventId, identity.trackerId, releaseWakeLock]);

  // Auto-refresh GPS + re-acquire screen wake lock immediately when returning from Home screen / WhatsApp
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || !isSharingRef.current) return;
      if (wakeLockRef.current === null) {
        acquireWakeLock();
      }
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            pushPosition(pos, true);
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
        );
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [acquireWakeLock, pushPosition]);

  // Clean up watch on full page unload only (not when navigating inside website)
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      releaseWakeLock();
    };
  }, [releaseWakeLock]);

  // Auto-resume silently if permission is already granted & user had an active sharing session
  const tryResumeForEvent = useCallback(
    async ({ eventId, eventTitle, routePath, waypoints }) => {
      if (isSharingRef.current || !eventId) return;
      const stored = readStoredActiveShare();
      if (!stored || stored.eventId !== eventId || !stored.name) return;
      if (!navigator.permissions?.query) return;
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        if (perm.state === 'granted') {
          startSharing({
            eventId,
            eventTitle: eventTitle || stored.eventTitle,
            name: stored.name,
            routePath,
            waypoints,
          });
        }
      } catch {
        // Ignore if permissions API unsupported
      }
    },
    [startSharing]
  );

  return (
    <LiveTrackerContext.Provider
      value={{
        identity,
        participantName,
        setParticipantName,
        activeEventId,
        activeEventTitle,
        isSharing,
        requestingGps,
        gpsError,
        setGpsError,
        wakeLockActive,
        acquireWakeLock,
        releaseWakeLock,
        lastFixTarget,
        lastGpsAccuracy,
        lastGpsAtMs,
        refreshGpsNow,
        startSharing,
        stopSharing,
        syncRouteGeometry,
        tryResumeForEvent,
      }}
    >
      {children}
    </LiveTrackerContext.Provider>
  );
}
