const DRAFT_PREFIX = 'srgm_app_draft_v1_';
const ACTIVE_EVENT_KEY = 'srgm_active_reg_event_v1';
const DB_NAME = 'srgm_draft_files_db';
const STORE_NAME = 'draft_files';

function openFilesDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadActiveRegistrationEvent() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_EVENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveActiveRegistrationEvent(eventObj) {
  if (typeof window === 'undefined') return;
  try {
    if (eventObj) {
      window.localStorage.setItem(ACTIVE_EVENT_KEY, JSON.stringify(eventObj));
    } else {
      window.localStorage.removeItem(ACTIVE_EVENT_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRegistrationDraft(eventId) {
  if (typeof window === 'undefined' || !eventId) return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${eventId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveRegistrationDraft(eventId, draftData) {
  if (typeof window === 'undefined' || !eventId) return;
  try {
    window.localStorage.setItem(`${DRAFT_PREFIX}${eventId}`, JSON.stringify(draftData));
  } catch {
    // Ignore storage quota errors
  }
}

export async function saveDraftFile(eventId, fieldKey, file) {
  if (!eventId) return;
  try {
    const db = await openFilesDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const key = `${eventId}:${fieldKey}`;
      if (file) {
        store.put(file, key);
      } else {
        store.delete(key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB errors
  }
}

export async function loadDraftFiles(eventId) {
  if (!eventId) return { photoFile: null, aadhaarFile: null };
  try {
    const db = await openFilesDb();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const photoReq = store.get(`${eventId}:photo`);
      const aadhaarReq = store.get(`${eventId}:aadhaar`);
      tx.oncomplete = () => {
        resolve({
          photoFile: photoReq.result || null,
          aadhaarFile: aadhaarReq.result || null,
        });
      };
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return result;
  } catch {
    return { photoFile: null, aadhaarFile: null };
  }
}

export async function clearRegistrationDraft(eventId) {
  if (typeof window !== 'undefined' && eventId) {
    try {
      window.localStorage.removeItem(`${DRAFT_PREFIX}${eventId}`);
    } catch {
      // Ignore
    }
  }
  await Promise.all([
    saveDraftFile(eventId, 'photo', null),
    saveDraftFile(eventId, 'aadhaar', null),
  ]);
}
