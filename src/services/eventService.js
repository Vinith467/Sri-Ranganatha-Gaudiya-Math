import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';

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
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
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

export async function updateApplicationOfficeReview(eventId, applicationId, { officeStatus, officeReasons }) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  await updateDoc(doc(db, 'events', eventId, 'applications', applicationId), {
    officeStatus,
    officeReasons,
    reviewedAt: serverTimestamp(),
  });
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
