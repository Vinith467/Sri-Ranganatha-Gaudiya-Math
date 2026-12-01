import React from 'react';
import { MapPin, Phone, Mail, Clock, ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import { TilakEmblem } from './SacredMotifs';

const CURRENT_YEAR = new Date().getFullYear();

export function VisitFooterSection({ siteInfo, dataSource }) {
  const { lang } = useLanguage();
  const root = UI_TRANSLATIONS[lang];
  const t = root.visitSection;

  return (
    <>
      <section id="visit" className="section section-sand">
        <div className="container visit-grid">
          <div className="visit-info">
            <span className="section-kicker">{t.kicker}</span>
            <h2>{t.title}</h2>
            <p className="section-lead-left">{t.lead}</p>

            <div className="contact-cards">
              <div className="contact-item">
                <MapPin size={20} />
                <div>
                  <strong>{t.addressLabel}</strong>
                  <p>{siteInfo.address}</p>
                </div>
              </div>

              <div className="contact-item">
                <Clock size={20} />
                <div>
                  <strong>{t.hoursLabel}</strong>
                  <p>
                    {root.morningLabel}: {siteInfo.morningHours} • {root.eveningLabel}:{' '}
                    {siteInfo.eveningHours}
                  </p>
                </div>
              </div>

              <div className="contact-item">
                <Phone size={20} />
                <div>
                  <strong>{t.phoneLabel}</strong>
                  <p>{siteInfo.phone}</p>
                </div>
              </div>

              <div className="contact-item">
                <Mail size={20} />
                <div>
                  <strong>{t.emailLabel}</strong>
                  <p>
                    <a href={`mailto:${siteInfo.email}`}>{siteInfo.email}</a>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="visit-card-panel">
            <div className="visit-mantra-box">
              <TilakEmblem size={44} className="visit-emblem" />
              <h3>{t.mantraTitle}</h3>
              <p className="maha-mantra">
                Hare Krishna Hare Krishna
                <br />
                Krishna Krishna Hare Hare
                <br />
                Hare Rama Hare Rama
                <br />
                Rama Rama Hare Hare
              </p>
              <a href="#events" className="btn btn-primary">
                {t.ctaEvents} <ExternalLink size={16} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <TilakEmblem size={30} />
            <div>
              <strong>{root.siteName}</strong>
              <p>{t.footerSubtitle}</p>
            </div>
          </div>

          <div className="footer-links">
            <a href="#lineage">{root.nav.lineage}</a>
            <a href="#events">{root.nav.events}</a>
            <a href="#festivals">{root.nav.festivals}</a>
            <a href="#seva">{root.nav.seva}</a>
            <a href="#gallery">{root.nav.gallery}</a>
          </div>

          <div className="footer-meta">
            <span>
              © {CURRENT_YEAR} {root.siteName}. {t.copyright}
            </span>
            <span className="data-source-pill">
              {dataSource === 'firebase' ? t.dataConnected : t.dataPreview}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
