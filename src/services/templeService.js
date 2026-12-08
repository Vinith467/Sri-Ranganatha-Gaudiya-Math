import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  DEFAULT_DARSHAN_SCHEDULE,
  DEFAULT_EVENTS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_LINEAGE_ERAS,
  DEFAULT_MATH_EVENTS,
  DEFAULT_SITE_INFO,
  DEFAULT_SEVA_OPTIONS,
} from '../data/templeContent';
import {
  normalizeEventMuttFields,
  normalizeMuttSpelling,
} from '../lib/padayatraHelpers';

/**
 * Loads landing page content from Firestore when configured.
 * Gracefully falls back to built-in default content when Firebase env vars
 * are missing or collections have not yet been seeded.
 */
export async function fetchLandingPageData() {
  if (!isFirebaseConfigured || !db) {
    return {
      source: 'local-defaults',
      siteInfo: DEFAULT_SITE_INFO,
      lineageEras: DEFAULT_LINEAGE_ERAS,
      schedule: DEFAULT_DARSHAN_SCHEDULE,
      mathEvents: DEFAULT_MATH_EVENTS,
      festivals: DEFAULT_EVENTS,
      sevaOptions: DEFAULT_SEVA_OPTIONS,
      gallery: DEFAULT_GALLERY_ITEMS,
    };
  }

  try {
    const [siteSnap, scheduleSnap, eventsSnap, sevaSnap, gallerySnap] = await Promise.all([
      getDoc(doc(db, 'site_config', 'landing')),
      getDocs(query(collection(db, 'darshan_schedule'), orderBy('minutesFromMidnight', 'asc'))),
      getDocs(collection(db, 'events')),
      getDocs(collection(db, 'seva_options')),
      getDocs(collection(db, 'gallery')),
    ]);

    const rawSiteInfo = siteSnap.exists()
      ? { ...DEFAULT_SITE_INFO, ...siteSnap.data() }
      : DEFAULT_SITE_INFO;

    const normalizedEmail =
      !rawSiteInfo.email ||
      rawSiteInfo.email === 'contact@sriranganathagaudiyamath.org' ||
      rawSiteInfo.email === 'contact@sriranganathagaudiyamutt.org'
        ? DEFAULT_SITE_INFO.email
        : rawSiteInfo.email;

    const siteInfo = {
      ...rawSiteInfo,
      name: normalizeMuttSpelling(rawSiteInfo.name),
      tagline: normalizeMuttSpelling(rawSiteInfo.tagline),
      heroDescription: normalizeMuttSpelling(rawSiteInfo.heroDescription),
      heroImageAlt: normalizeMuttSpelling(rawSiteInfo.heroImageAlt),
      address: normalizeMuttSpelling(rawSiteInfo.address),
      email: normalizedEmail,
    };

    const schedule = !scheduleSnap.empty
      ? scheduleSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : DEFAULT_DARSHAN_SCHEDULE;

    const allEventDocs = eventsSnap.docs.map((d) =>
      normalizeEventMuttFields({ id: d.id, ...d.data() })
    );
    const firestoreMathEvents = allEventDocs.filter((evt) => evt.entryType !== 'festival');
    const firestoreFestivals = allEventDocs
      .filter((evt) => evt.entryType === 'festival')
      .sort((a, b) => {
        const activeA = a.isVisible !== false ? 1 : 0;
        const activeB = b.isVisible !== false ? 1 : 0;
        if (activeB !== activeA) return activeB - activeA;
        const tA = a.createdAt?.toMillis?.() ?? a.createdAtMs ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? b.createdAtMs ?? 0;
        return tB - tA;
      });

    const mathEvents =
      firestoreMathEvents.length > 0 ? firestoreMathEvents : DEFAULT_MATH_EVENTS;
    const festivals = firestoreFestivals.length > 0 ? firestoreFestivals : DEFAULT_EVENTS;

    const sevaOptions = !sevaSnap.empty
      ? sevaSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : DEFAULT_SEVA_OPTIONS;

    const gallery = !gallerySnap.empty
      ? gallerySnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : DEFAULT_GALLERY_ITEMS;

    return {
      source: 'firebase',
      siteInfo,
      lineageEras: DEFAULT_LINEAGE_ERAS,
      schedule,
      mathEvents,
      festivals,
      sevaOptions,
      gallery,
    };
  } catch (error) {
    console.warn('Unable to load Firestore landing data, using defaults:', error);
    return {
      source: 'local-defaults',
      siteInfo: DEFAULT_SITE_INFO,
      lineageEras: DEFAULT_LINEAGE_ERAS,
      schedule: DEFAULT_DARSHAN_SCHEDULE,
      mathEvents: DEFAULT_MATH_EVENTS,
      festivals: DEFAULT_EVENTS,
      sevaOptions: DEFAULT_SEVA_OPTIONS,
      gallery: DEFAULT_GALLERY_ITEMS,
    };
  }
}
