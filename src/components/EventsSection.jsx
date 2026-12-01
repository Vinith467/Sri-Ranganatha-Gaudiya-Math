import React from 'react';
import { Calendar, Clock, MapPin, ArrowRight, Sparkles } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

export function EventsSection({ events = [], onSelectEvent }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].eventsSection;
  const isSingle = events.length === 1;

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
          <div className={`math-events-grid ${isSingle ? 'is-single' : ''}`}>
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

              return (
                <article
                  key={evt.id}
                  className={`math-event-card ${isSingle ? 'is-featured-horizontal' : ''} ${isOpen ? 'is-clickable' : ''}`}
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
                          <MapPin size={13} /> <span className="math-event-location-text">{location}</span>
                        </span>
                      )}
                    </div>

                    <p className="math-event-desc">{description}</p>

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
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
