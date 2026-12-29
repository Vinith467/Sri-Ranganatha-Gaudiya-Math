import React, { useEffect, useState } from 'react';
import { Navigation, Square } from 'lucide-react';
import { LiveTrackerProvider } from './context/LiveTrackerContext';
import { useLiveTracker } from './context/useLiveTracker';
import {
  DEFAULT_EVENTS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_LINEAGE_ERAS,
  DEFAULT_MATH_EVENTS,
  DEFAULT_SEVA_OPTIONS,
  DEFAULT_SITE_INFO,
} from './data/templeContent';
import {
  loadActiveRegistrationEvent,
  saveActiveRegistrationEvent,
} from './lib/draftStorage';
import { fetchLandingPageData } from './services/templeService';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { LineageSection } from './components/LineageSection';
import { EventsSection } from './components/EventsSection';
import { FestivalsSection } from './components/FestivalsSection';
import { SevaSection } from './components/SevaSection';
import { GallerySection } from './components/GallerySection';
import { VisitFooterSection } from './components/VisitFooterSection';
import { EventRegistrationPage } from './components/EventRegistrationPage';
import { EventLiveRoutePage } from './components/EventLiveRoutePage';
import { AdminPortal } from './components/AdminPortal';
import { PolicyPages } from './components/PolicyPages';

const VALID_POLICY_HASHES = ['privacy', 'terms', 'refund', 'contact'];

function getPolicyFromHash() {
  if (typeof window === 'undefined') return '';
  const clean = (window.location.hash || '').replace(/^#\/?/, '').split(/[/?#]/)[0].toLowerCase();
  return VALID_POLICY_HASHES.includes(clean) ? clean : '';
}

function isAdminHash() {
  if (typeof window === 'undefined') return false;
  return /^#admin(\/|$)/i.test(window.location.hash || '');
}

function getRouteEventIdFromHash() {
  if (typeof window === 'undefined') return '';
  const match = (window.location.hash || '').match(/^#route\/([^/?#]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

function LiveTrackerFloatingPill({ onOpenRoute }) {
  const { isSharing, activeEventId, activeEventTitle, participantName, stopSharing } =
    useLiveTracker();

  if (!isSharing || !activeEventId) return null;

  return (
    <div className="live-floating-bar" role="status" aria-live="polite">
      <span className="live-dot" />
      <span className="live-floating-text">
        Live GPS: <strong>{participantName}</strong> ({activeEventTitle})
      </span>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => onOpenRoute?.({ id: activeEventId, title: activeEventTitle })}
      >
        <Navigation size={13} /> Open Map
      </button>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={stopSharing}
      >
        <Square size={12} /> Stop
      </button>
    </div>
  );
}

export function App() {
  return (
    <LiveTrackerProvider>
      <AppContent />
    </LiveTrackerProvider>
  );
}

function AppContent() {
  const [landingData, setLandingData] = useState({
    source: 'local-defaults',
    siteInfo: DEFAULT_SITE_INFO,
    lineageEras: DEFAULT_LINEAGE_ERAS,
    mathEvents: DEFAULT_MATH_EVENTS,
    festivals: DEFAULT_EVENTS,
    sevaOptions: DEFAULT_SEVA_OPTIONS,
    gallery: DEFAULT_GALLERY_ITEMS,
  });

  const [selectedEvent, setSelectedEvent] = useState(() => loadActiveRegistrationEvent());
  const [routeEventId, setRouteEventId] = useState(() => getRouteEventIdFromHash());
  const [activePolicy, setActivePolicy] = useState(() => getPolicyFromHash());
  const [isAdminOpen, setIsAdminOpen] = useState(() => isAdminHash());

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminOpen(isAdminHash());
      setRouteEventId(getRouteEventIdFromHash());
      setActivePolicy(getPolicyFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    fetchLandingPageData().then((data) => {
      if (active) setLandingData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const openEventRegistration = (evt) => {
    setSelectedEvent(evt);
    saveActiveRegistrationEvent(evt);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeEventRegistration = () => {
    setSelectedEvent(null);
    saveActiveRegistrationEvent(null);
    setTimeout(() => {
      document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleEventsChanged = (updatedFirestoreEvents) => {
    setLandingData((prev) => ({
      ...prev,
      mathEvents:
        updatedFirestoreEvents.length > 0 ? updatedFirestoreEvents : DEFAULT_MATH_EVENTS,
    }));
  };

  const handleFestivalsChanged = (updatedFirestoreFestivals) => {
    setLandingData((prev) => ({
      ...prev,
      festivals:
        updatedFirestoreFestivals.length > 0 ? updatedFirestoreFestivals : DEFAULT_EVENTS,
    }));
  };

  const openEventRoute = (evt) => {
    if (!evt?.id) return;
    window.location.hash = `#route/${encodeURIComponent(evt.id)}`;
    setRouteEventId(evt.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeEventRoute = () => {
    window.history.replaceState(null, '', '#events');
    setRouteEventId('');
    setTimeout(() => {
      document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const activeRouteEvent = routeEventId
    ? landingData.mathEvents.find((e) => e.id === routeEventId) || {
        id: routeEventId,
        title: 'Padayatra Live Route',
      }
    : null;

  if (isAdminOpen) {
    return (
      <AdminPortal
        onBackToSite={() => {
          if (window.location.hash.startsWith('#admin')) {
            window.history.replaceState(null, '', '#home');
          }
          setIsAdminOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onEventsChanged={handleEventsChanged}
        onFestivalsChanged={handleFestivalsChanged}
      />
    );
  }

  if (activeRouteEvent) {
    return (
      <EventLiveRoutePage
        event={activeRouteEvent}
        onBack={closeEventRoute}
      />
    );
  }

  if (selectedEvent) {
    return (
      <EventRegistrationPage
        event={selectedEvent}
        onBack={closeEventRegistration}
      />
    );
  }

  if (activePolicy) {
    return (
      <PolicyPages
        activePolicy={activePolicy}
        siteInfo={landingData.siteInfo}
        onSelectPolicy={(policyId) => {
          window.location.hash = `#${policyId}`;
          setActivePolicy(policyId);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBack={() => {
          window.history.replaceState(null, '', '#home');
          setActivePolicy('');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="page-shell">
      <Navbar
        siteInfo={landingData.siteInfo}
        onOpenAdmin={() => {
          if (!isAdminHash()) {
            window.location.hash = '#admin';
          }
          setIsAdminOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
      <main>
        <HeroSection siteInfo={landingData.siteInfo} />
        <LineageSection eras={landingData.lineageEras} />
        <EventsSection
          events={landingData.mathEvents}
          onSelectEvent={openEventRegistration}
          onOpenRoute={openEventRoute}
        />
        <FestivalsSection events={landingData.festivals} />
        <SevaSection sevaOptions={landingData.sevaOptions} />
        <GallerySection gallery={landingData.gallery} />
      </main>
      <VisitFooterSection siteInfo={landingData.siteInfo} />
      <LiveTrackerFloatingPill onOpenRoute={openEventRoute} />
    </div>
  );
}

export default App;
