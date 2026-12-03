import React, { useEffect, useState } from 'react';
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
import { AdminPortal } from './components/AdminPortal';

function isAdminHash() {
  if (typeof window === 'undefined') return false;
  return /^#admin(\/|$)/i.test(window.location.hash || '');
}

export function App() {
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
  const [isAdminOpen, setIsAdminOpen] = useState(() => isAdminHash());

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminOpen(isAdminHash());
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

  if (selectedEvent) {
    return (
      <EventRegistrationPage
        event={selectedEvent}
        onBack={closeEventRegistration}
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
        />
        <FestivalsSection events={landingData.festivals} />
        <SevaSection sevaOptions={landingData.sevaOptions} />
        <GallerySection gallery={landingData.gallery} />
      </main>
      <VisitFooterSection siteInfo={landingData.siteInfo} />
    </div>
  );
}

export default App;
