import React from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Clock,
  Crown,
  Gift,
  MapPin,
  Medal,
  Navigation,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

function formatRankNumber(num) {
  return String(num).padStart(2, '0');
}

function EventSponsorsShowcase({ topSponsors = [], t }) {
  if (!topSponsors || topSponsors.length === 0) return null;

  const ranked = topSponsors.slice(0, 10).map((s, idx) => ({
    ...s,
    rank: s.rank || idx + 1,
  }));

  const chiefPatron = ranked[0] || null;
  const podiumPatrons = ranked.slice(1, 3);
  const subsequentPatrons = ranked.slice(3, 10);

  return (
    <aside
      className="event-sponsors-showcase"
      aria-label={t.sponsorsTitle}
    >
      <div className="sponsors-showcase-head">
        <div className="sponsors-head-icon" aria-hidden="true">
          <Crown size={18} />
        </div>
        <div>
          <h4>{t.sponsorsTitle}</h4>
          <p>{t.sponsorsSubtitle}</p>
        </div>
      </div>

      {/* Rank #1 — Crowned Chief Patron Banner */}
      {chiefPatron && (
        <div className="sponsor-card-rank-1">
          <div className="sponsor-rank-1-top">
            <span className="sponsor-crown-seal" aria-hidden="true">
              <Crown size={18} />
            </span>
            <span className="sponsor-tier-ribbon tier-ribbon-1">
              #1 • {t.sponsorTierChief}
            </span>
          </div>
          <div className="sponsor-rank-1-name">{chiefPatron.name}</div>
          {chiefPatron.items && (
            <div className="sponsor-item-chip is-gold">
              <Gift size={12} />
              <span>
                {t.sponsorItemsPrefix} {chiefPatron.items}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Ranks #2 & #3 — Elevated Metallic Podium Pair */}
      {podiumPatrons.length > 0 && (
        <div
          className={`sponsor-podium-grid ${podiumPatrons.length === 1 ? 'is-one' : ''}`}
        >
          {podiumPatrons.map((patron) => {
            const isSecond = patron.rank === 2;
            return (
              <div
                key={patron.id || `${patron.rank}-${patron.name}`}
                className={`sponsor-podium-card ${
                  isSecond ? 'sponsor-card-rank-2' : 'sponsor-card-rank-3'
                }`}
              >
                <div className="sponsor-podium-top">
                  <span className="sponsor-podium-crest" aria-hidden="true">
                    {isSecond ? <Medal size={15} /> : <Award size={15} />}
                  </span>
                  <span className="sponsor-podium-tier">
                    #{patron.rank} • {isSecond ? t.sponsorTierSilver : t.sponsorTierBronze}
                  </span>
                </div>
                <div className="sponsor-podium-name">{patron.name}</div>
                {patron.items && (
                  <div className="sponsor-item-chip">
                    <Gift size={11} />
                    <span>{patron.items}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ranks #4 to #10 — Descending Honour Staircase (Amounts hidden) */}
      {subsequentPatrons.length > 0 && (
        <ol className="sponsor-honour-list">
          {subsequentPatrons.map((patron) => {
            const barWidth = `${Math.max(28, 98 - (patron.rank - 3) * 10)}%`;
            return (
              <li
                key={patron.id || `${patron.rank}-${patron.name}`}
                className={`sponsor-honour-row rank-depth-${
                  patron.rank <= 5 ? 'upper' : 'lower'
                }`}
              >
                <span className="sponsor-row-seal">{formatRankNumber(patron.rank)}</span>
                <div className="sponsor-row-content">
                  <div className="sponsor-row-head">
                    <span className="sponsor-row-name">{patron.name}</span>
                    {patron.items && (
                      <span className="sponsor-row-item">
                        <Gift size={11} /> {patron.items}
                      </span>
                    )}
                  </div>
                  <div className="sponsor-tier-track" aria-hidden="true">
                    <span
                      className="sponsor-tier-fill"
                      style={{ width: barWidth }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}

export function EventsSection({ events = [], onSelectEvent, onOpenRoute }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].eventsSection;
  const isSingle = events.length === 1;
  const anyHasSponsors = events.some(
    (evt) => Array.isArray(evt.topSponsors) && evt.topSponsors.length > 0
  );

  return (
    <section id="events" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{t.kicker}</span>
          <h2>{t.title}</h2>
          <p className="section-lead">{t.lead}</p>
          <LotusDivider />
        </div>

        {events.length === 0 ? (
          <div className="empty-events-box">
            <Sparkles size={24} />
            <p>{t.emptyState}</p>
          </div>
        ) : (
          <div
            className={`math-events-grid ${isSingle && !anyHasSponsors ? 'is-single' : ''} ${
              anyHasSponsors ? 'has-sponsors-layout' : ''
            }`}
          >
            {events.map((evt) => {
              const title = lang === 'kn' && evt.titleKn ? evt.titleKn : evt.title;
              const description =
                lang === 'kn' && evt.descriptionKn ? evt.descriptionKn : evt.description;
              const dateLabel =
                lang === 'kn' && evt.dateLabelKn ? evt.dateLabelKn : evt.dateLabel;
              const timeLabel =
                lang === 'kn' && evt.timeLabelKn ? evt.timeLabelKn : evt.timeLabel;
              const location =
                lang === 'kn' && evt.locationKn ? evt.locationKn : evt.location;
              const isOpen = evt.registrationOpen !== false;
              const topSponsors = Array.isArray(evt.topSponsors)
                ? evt.topSponsors.slice(0, 10)
                : [];
              const hasEventSponsors = topSponsors.length > 0;

              const eventCard = (
                <article
                  key={hasEventSponsors ? undefined : evt.id}
                  className={`math-event-card ${
                    isSingle && !hasEventSponsors ? 'is-featured-horizontal' : ''
                  } ${isOpen ? 'is-clickable' : ''}`}
                  onClick={() => isOpen && onSelectEvent?.(evt)}
                >
                  <div className="math-event-media">
                    <CloudinaryImage
                      publicId={evt.imagePublicId}
                      alt={title}
                      width={800}
                      height={450}
                      eager
                      className="event-image"
                      fallbackTitle={title}
                      fallbackSubtitle={dateLabel}
                      variant={evt.id}
                    />
                  </div>

                  <div className="math-event-body">
                    <div className="math-event-top">
                      <span
                        className={`event-status-badge-inline ${isOpen ? 'is-open' : 'is-closed'}`}
                      >
                        {isOpen ? t.seatsOrStatusOpen : t.seatsOrStatusClosed}
                      </span>
                    </div>

                    <h3>{title}</h3>

                    <div className="math-event-meta">
                      <div className="math-event-time-row">
                        {dateLabel && (
                          <span>
                            <Calendar size={13} /> {dateLabel}
                          </span>
                        )}
                        {timeLabel && (
                          <span>
                            <Clock size={13} /> {timeLabel}
                          </span>
                        )}
                      </div>
                      {location && (
                        <span className="math-event-location">
                          <MapPin size={13} />{' '}
                          <span className="math-event-location-text">{location}</span>
                        </span>
                      )}
                    </div>

                    <p className="math-event-desc">{description}</p>

                    <div className="event-card-actions">
                      <button
                        type="button"
                        disabled={!isOpen}
                        className={`btn btn-sm ${isOpen ? 'btn-primary' : 'btn-outline'} event-action-btn`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isOpen) onSelectEvent?.(evt);
                        }}
                      >
                        {isOpen ? t.registerBtn : t.closedBtn}
                        {isOpen && <ArrowRight size={15} />}
                      </button>

                      {evt.routeEnabled !== false && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm event-route-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenRoute?.(evt);
                          }}
                        >
                          <Navigation size={14} /> {t.routeProgressBtn}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );

              if (!hasEventSponsors) {
                return eventCard;
              }

              return (
                <div key={evt.id} className="event-with-sponsors-row">
                  {eventCard}
                  <EventSponsorsShowcase topSponsors={topSponsors} t={t} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
