import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { normalizeEventMuttFields } from '../lib/padayatraHelpers';

export async function createMathEvent(eventPayload) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const ref = await addDoc(collection(db, 'events'), {
    ...eventPayload,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateMathEvent(eventId, updates) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await updateDoc(doc(db, 'events', eventId), updates);
}

export async function deleteMathEvent(eventId) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await deleteDoc(doc(db, 'events', eventId));
}

export async function fetchAllMathEvents() {
  if (!isFirebaseConfigured || !db) return [];
  const snap = await getDocs(collection(db, 'events'));
  return snap.docs
    .map((d) => normalizeEventMuttFields({ id: d.id, ...d.data() }))
    .filter((evt) => evt.entryType !== 'festival');
}

function sortFestivalList(list = []) {
  return [...list].sort((a, b) => {
    const activeA = a.isVisible !== false ? 1 : 0;
    const activeB = b.isVisible !== false ? 1 : 0;
    if (activeB !== activeA) return activeB - activeA;
    const tA = a.createdAt?.toMillis?.() ?? a.createdAtMs ?? 0;
    const tB = b.createdAt?.toMillis?.() ?? b.createdAtMs ?? 0;
    return tB - tA;
  });
}

export async function fetchAllFestivals() {
  if (!isFirebaseConfigured || !db) return [];
  const snap = await getDocs(collection(db, 'events'));
  const rows = snap.docs
    .map((d) => normalizeEventMuttFields({ id: d.id, ...d.data() }))
    .filter((evt) => evt.entryType === 'festival');
  return sortFestivalList(rows);
}

export async function createFestivalEvent(festivalPayload) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const ref = await addDoc(collection(db, 'events'), {
    ...festivalPayload,
    isVisible: festivalPayload.isVisible !== false,
    endDate: String(festivalPayload.endDate || '').trim(),
    entryType: 'festival',
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateFestivalEvent(festivalId, updates) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await updateDoc(doc(db, 'events', festivalId), {
    ...updates,
    entryType: 'festival',
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFestivalEvent(festivalId) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await deleteDoc(doc(db, 'events', festivalId));
}

export async function submitEventApplication(eventId, applicationData) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const applicationsRef = collection(db, 'events', eventId, 'applications');
  const docRef = await addDoc(applicationsRef, {
    ...applicationData,
    officeStatus: 'Pending',
    officeReasons: '',
    submittedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function fetchEventApplications(eventId) {
  if (!isFirebaseConfigured || !db) return [];
  const q = query(
    collection(db, 'events', eventId, 'applications'),
    orderBy('submittedAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateApplicationOfficeReview(
  eventId,
  applicationId,
  {
    officeStatus,
    officeReasons,
    paymentStatus,
    paymentAmount,
    paymentNote,
    paymentSource,
    razorpayPaymentId,
  }
) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const updates = {
    officeStatus,
    officeReasons,
    reviewedAt: serverTimestamp(),
  };
  if (paymentStatus !== undefined) {
    updates.paymentStatus = paymentStatus;
    updates.paymentUpdatedAt = serverTimestamp();
    if (paymentStatus === 'Paid' && paymentSource === 'Manual / Office') {
      updates.paymentSource = 'Manual / Office';
      updates.paidAt = serverTimestamp();
    }
  }
  if (paymentAmount !== undefined && paymentAmount !== '') {
    const parsedAmt = Number(paymentAmount);
    if (Number.isFinite(parsedAmt) && parsedAmt >= 0) {
      updates.paymentAmount = parsedAmt;
    }
  }
  if (paymentNote !== undefined) {
    updates.paymentNote = String(paymentNote || '').trim();
  }
  if (razorpayPaymentId !== undefined) {
    updates.razorpayPaymentId = String(razorpayPaymentId || '').trim();
  }
  await updateDoc(doc(db, 'events', eventId, 'applications', applicationId), updates);
}

export async function updateEventApplication(eventId, applicationId, updatedFields) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await updateDoc(doc(db, 'events', eventId, 'applications', applicationId), {
    ...updatedFields,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Sort event sponsors by monetary contribution descending, then item sponsors and creation order.
 */
export function sortSponsorsDescending(sponsors = []) {
  return [...sponsors].sort((a, b) => {
    const amountA = a.hasAmount ? Number(a.amount) || 0 : 0;
    const amountB = b.hasAmount ? Number(b.amount) || 0 : 0;
    if (amountB !== amountA) return amountB - amountA;
    const itemsA = a.hasItems && a.items?.trim() ? 1 : 0;
    const itemsB = b.hasItems && b.items?.trim() ? 1 : 0;
    if (itemsB !== itemsA) return itemsB - itemsA;
    const timeA = a.createdAt?.toMillis?.() ?? a.createdAtMs ?? 0;
    const timeB = b.createdAt?.toMillis?.() ?? b.createdAtMs ?? 0;
    if (timeA !== timeB) return timeA - timeB;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

/**
 * Strip private phone numbers and exact rupee amounts before publishing top 10 rankings to the public event doc.
 */
export function buildPublicTopSponsors(sponsors = []) {
  return sortSponsorsDescending(sponsors)
    .slice(0, 10)
    .map((s, index) => ({
      id: s.id,
      rank: index + 1,
      name: String(s.name || '').trim(),
      items: s.hasItems && s.items ? String(s.items).trim() : '',
    }))
    .filter((s) => s.name);
}

export async function fetchEventSponsors(eventId) {
  if (!isFirebaseConfigured || !db || !eventId) return [];
  const snap = await getDocs(collection(db, 'events', eventId, 'sponsors'));
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return sortSponsorsDescending(rows);
}

export async function syncPublicTopSponsors(eventId) {
  const sortedSponsors = await fetchEventSponsors(eventId);
  const topSponsors = buildPublicTopSponsors(sortedSponsors);
  await updateDoc(doc(db, 'events', eventId), {
    topSponsors,
    sponsorsUpdatedAt: serverTimestamp(),
  });
  return { sponsors: sortedSponsors, topSponsors };
}

export async function createEventSponsor(eventId, sponsorData) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const hasAmount = Boolean(sponsorData.hasAmount);
  const hasItems = Boolean(sponsorData.hasItems);
  const paymentMode = hasAmount ? String(sponsorData.paymentMode || '').trim() : '';
  const upiReceiverName =
    hasAmount && paymentMode === 'UPI'
      ? String(sponsorData.upiReceiverName || '').trim()
      : '';
  await addDoc(collection(db, 'events', eventId, 'sponsors'), {
    name: String(sponsorData.name || '').trim(),
    phone: String(sponsorData.phone || '').trim(),
    hasAmount,
    amount: hasAmount ? Math.max(0, Number(sponsorData.amount) || 0) : 0,
    paymentMode,
    upiReceiverName,
    hasItems,
    items: hasItems ? String(sponsorData.items || '').trim() : '',
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return syncPublicTopSponsors(eventId);
}

export async function updateEventSponsor(eventId, sponsorId, sponsorData) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const hasAmount = Boolean(sponsorData.hasAmount);
  const hasItems = Boolean(sponsorData.hasItems);
  const paymentMode = hasAmount ? String(sponsorData.paymentMode || '').trim() : '';
  const upiReceiverName =
    hasAmount && paymentMode === 'UPI'
      ? String(sponsorData.upiReceiverName || '').trim()
      : '';
  await updateDoc(doc(db, 'events', eventId, 'sponsors', sponsorId), {
    name: String(sponsorData.name || '').trim(),
    phone: String(sponsorData.phone || '').trim(),
    hasAmount,
    amount: hasAmount ? Math.max(0, Number(sponsorData.amount) || 0) : 0,
    paymentMode,
    upiReceiverName,
    hasItems,
    items: hasItems ? String(sponsorData.items || '').trim() : '',
    updatedAt: serverTimestamp(),
  });
  return syncPublicTopSponsors(eventId);
}

export async function deleteEventSponsor(eventId, sponsorId) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await deleteDoc(doc(db, 'events', eventId, 'sponsors', sponsorId));
  return syncPublicTopSponsors(eventId);
}

/**
 * Save Admin-configured Padayatra route (waypoints + road-snapped polyline) onto the event document.
 */
export async function saveEventRoute(
  eventId,
  {
    routeEnabled = true,
    routeName = '',
    routeTotalDays = 1,
    routeWaypoints = [],
    routePath = [],
    routeDistanceKm = 0,
  }
) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const cleanWaypoints = (routeWaypoints || []).map((w, idx) => ({
    id: w.id || `wp_${idx + 1}`,
    name: String(w.name || `Stop ${idx + 1}`).trim(),
    stopType: w.stopType || (idx === 0 ? 'start' : 'checkpoint'),
    dayNumber: Math.max(1, parseInt(w.dayNumber, 10) || 1),
    note: String(w.note || '').trim(),
    lat: Number(w.lat),
    lng: Number(w.lng),
  }));
  const cleanPath = (routePath || []).map((p) => ({
    lat: Number(p.lat),
    lng: Number(p.lng),
  }));
  const computedDays = Math.max(
    1,
    Number(routeTotalDays) || 1,
    ...cleanWaypoints.map((w) => w.dayNumber || 1)
  );
  const payload = {
    routeEnabled: Boolean(routeEnabled),
    routeName: String(routeName || '').trim(),
    routeTotalDays: computedDays,
    routeWaypoints: cleanWaypoints,
    routePath: cleanPath,
    routeDistanceKm: Number(routeDistanceKm) || 0,
    routeUpdatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, 'events', eventId), payload);
  return payload;
}

export function subscribeEventDoc(eventId, onUpdate, onError) {
  if (!isFirebaseConfigured || !db || !eventId) return () => {};
  return onSnapshot(
    doc(db, 'events', eventId),
    (snap) => {
      if (snap.exists()) {
        onUpdate?.(normalizeEventMuttFields({ id: snap.id, ...snap.data() }));
      }
    },
    (err) => onError?.(err)
  );
}

export async function upsertLiveTracker(eventId, trackerId, trackerData) {
  if (!isFirebaseConfigured || !db || !eventId || !trackerId) {
    throw new Error('Firebase is not configured.');
  }
  await setDoc(
    doc(db, 'events', eventId, 'live_trackers', trackerId),
    {
      trackerId,
      name: String(trackerData.name || 'Padayatri').trim(),
      lat: Number(trackerData.lat),
      lng: Number(trackerData.lng),
      accuracy: Number.isFinite(Number(trackerData.accuracy))
        ? Math.round(Number(trackerData.accuracy))
        : null,
      speedKmh: Number.isFinite(Number(trackerData.speedKmh))
        ? Math.round(Number(trackerData.speedKmh) * 10) / 10
        : 0,
      progressPct: Number(trackerData.progressPct) || 0,
      coveredKm: Number(trackerData.coveredKm) || 0,
      remainingKm: Number(trackerData.remainingKm) || 0,
      nextStopName: String(trackerData.nextStopName || '').trim(),
      isActive: true,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function stopLiveTracker(eventId, trackerId) {
  if (!isFirebaseConfigured || !db || !eventId || !trackerId) return;
  await setDoc(
    doc(db, 'events', eventId, 'live_trackers', trackerId),
    {
      isActive: false,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function deleteLiveTracker(eventId, trackerId) {
  if (!isFirebaseConfigured || !db || !eventId || !trackerId) return;
  await deleteDoc(doc(db, 'events', eventId, 'live_trackers', trackerId));
}

export function subscribeEventLiveTrackers(eventId, onUpdate, onError) {
  if (!isFirebaseConfigured || !db || !eventId) return () => {};
  const MAX_AGE_MS = 8 * 60 * 60 * 1000; // Show walkers updated within last 8 hours
  return onSnapshot(
    collection(db, 'events', eventId, 'live_trackers'),
    (snap) => {
      const cutoff = Date.now() - MAX_AGE_MS;
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(
          (t) =>
            t.isActive !== false &&
            Number.isFinite(Number(t.lat)) &&
            Number.isFinite(Number(t.lng)) &&
            (!t.updatedAtMs || Number(t.updatedAtMs) >= cutoff)
        )
        .sort((a, b) => (Number(b.progressPct) || 0) - (Number(a.progressPct) || 0));
      onUpdate?.(rows);
    },
    (err) => onError?.(err)
  );
}
