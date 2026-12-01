import React, { useMemo } from 'react';
import { Calendar, Clock, HeartHandshake } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';

function getDarshanStatus() {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const isMorningOpen = currentMinutes >= 270 && currentMinutes < 750;
  const isEveningOpen = currentMinutes >= 990 && currentMinutes < 1245;
  return isMorningOpen || isEveningOpen;
}

export function HeroSection({ siteInfo }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang];
  const isOpen = useMemo(() => getDarshanStatus(), []);

  return (
    <section id="home" className="hero-wrapper">
      <div className="hero-top-banner">
        <img
          src="/images/hero1.webp"
          alt="Pancha-Tattva Harinam Sankirtan at Sri Ranganatha Gaudiya Math"
          className="hero-top-banner-img"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </div>

      <div className="hero-section">
        <div className="hero-ambient" aria-hidden="true" />
        <div className="container hero-grid">
        <div className="hero-content">
          <h1 className="hero-title">{t.siteName}</h1>
          <p className="hero-subtitle">{t.hero.tagline}</p>
          <p className="hero-description">{t.hero.description}</p>

          <div className="hero-cta-group">
            <a href="#events" className="btn btn-primary">
              <Calendar size={18} />
              {t.hero.ctaEvents}
            </a>
            <a href="#seva" className="btn btn-outline">
              <HeartHandshake size={18} />
              {t.hero.ctaSeva}
            </a>
          </div>

          <div className="hero-status-card" aria-live="polite">
            <div className="status-indicator-row">
              <span
                className={`status-dot ${isOpen ? 'is-open' : 'is-resting'}`}
                aria-hidden="true"
              />
              <strong>{isOpen ? t.hero.darshanOpen : t.hero.darshanResting}</strong>
            </div>
            <p className="next-ritual-line">
              <Clock size={14} />
              <span>
                {t.morningLabel}: <strong>{siteInfo.morningHours}</strong> • {t.eveningLabel}:{' '}
                <strong>{siteInfo.eveningHours}</strong>
              </span>
            </p>
          </div>

          <blockquote className="hero-verse-card">
            <p className="verse-sanskrit">{siteInfo.dailyQuote.verse}</p>
            <p className="verse-meaning">“{t.hero.verseMeaning}”</p>
            <footer className="verse-source">{t.hero.verseSource}</footer>
          </blockquote>
        </div>

        <div className="hero-visual">
          <div className="sacred-arch-frame">
            <CloudinaryImage
              publicId={siteInfo.heroImagePublicId}
              alt={siteInfo.heroImageAlt}
              width={900}
              height={1100}
              priority
              className="hero-arch-image"
              fallbackTitle={t.hero.fallbackTitle}
              fallbackSubtitle={t.hero.fallbackSubtitle}
              variant="hero"
            />
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
