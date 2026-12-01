import React, { useState } from 'react';
import { Menu, X, Clock, MapPin, Languages, Shield } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';

export function Navbar({ siteInfo, onOpenAdmin }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, toggleLang } = useLanguage();
  const t = UI_TRANSLATIONS[lang];

  const navLinks = [
    { href: '#home', label: t.nav.home },
    { href: '#lineage', label: t.nav.lineage },
    { href: '#events', label: t.nav.events },
    { href: '#festivals', label: t.nav.festivals },
    { href: '#seva', label: t.nav.seva },
    { href: '#gallery', label: t.nav.gallery },
    { href: '#visit', label: t.nav.visit },
  ];

  return (
    <header className="site-header">
      <div className="top-sacred-strip">
        <div className="container top-strip-inner">
          <span className="top-invocation">{t.invocation}</span>
          <div className="top-strip-meta">
            <span>
              <Clock size={14} /> {t.morningLabel}: {siteInfo.morningHours}
            </span>
            <span className="dot-sep" aria-hidden="true">
              •
            </span>
            <span>
              {t.eveningLabel}: {siteInfo.eveningHours}
            </span>
          </div>
        </div>
      </div>

      <nav className="main-nav" aria-label="Main Navigation">
        <div className="container nav-inner">
          <a href="#home" className="brand-link" onClick={() => setMobileOpen(false)}>
            <img
              src="/images/logo.png"
              alt={t.siteName}
              className="brand-logo-img"
              loading="eager"
              fetchPriority="high"
            />
            <div className="brand-text">
              <span className="brand-name">{t.siteName}</span>
              <span className="brand-sub">{t.brandSub}</span>
            </div>
          </a>

          <ul className="nav-links">
            {navLinks.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>

          <div className="nav-actions">
            <button
              type="button"
              className="lang-toggle-btn"
              onClick={toggleLang}
              aria-label="Toggle language between English and Kannada"
              title={lang === 'en' ? 'Switch to Kannada (ಕನ್ನಡ)' : 'Switch to English'}
            >
              <Languages size={16} />
              <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
            </button>

            <button
              type="button"
              className="admin-nav-btn"
              onClick={onOpenAdmin}
              title={t.nav.admin}
            >
              <Shield size={15} />
              <span>{t.nav.admin}</span>
            </button>

            <a href="#seva" className="btn btn-primary btn-sm nav-seva-cta">
              {t.nav.offerSeva}
            </a>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="mobile-drawer">
            <ul>
              {navLinks.map((item) => (
                <li key={item.href}>
                  <a href={item.href} onClick={() => setMobileOpen(false)}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mobile-drawer-footer">
              <p>
                <MapPin size={14} /> {siteInfo.address}
              </p>
              <div className="mobile-drawer-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    onOpenAdmin?.();
                    setMobileOpen(false);
                  }}
                >
                  <Shield size={15} /> {t.nav.admin}
                </button>
                <a
                  href="#seva"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMobileOpen(false)}
                >
                  {t.nav.offerSeva}
                </a>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
