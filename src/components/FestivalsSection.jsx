import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, Clock, MapPin, X } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { FESTIVALS_TRANSLATIONS_KN, UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

function hasLongDescription(text) {
  if (!text) return false;
  return text.trim().length > 120 || text.includes('\n');
}

export function FestivalsSection({ events }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [readingFestival, setReadingFestival] = useState(null);
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].festivalsSection;

  useEffect(() => {
    if (!readingFestival) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setReadingFestival(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingFestival]);

  const localizedEvents = useMemo(() => {
    return events.map((item) => {
      const kn = lang === 'kn' ? FESTIVALS_TRANSLATIONS_KN[item.id] : null;
      return {
        ...item,
        displayTitle: lang === 'kn' ? item.titleKn || kn?.title || item.title : item.title,
        displayCategory:
          lang === 'kn'
            ? item.categoryKn || kn?.category || item.category
            : item.category,
        displayDate:
          lang === 'kn' ? item.dateLabelKn || kn?.dateLabel || item.dateLabel : item.dateLabel,
        displayTime:
          lang === 'kn' ? item.timeLabelKn || kn?.timeLabel || item.timeLabel : item.timeLabel,
        displayLocation:
          lang === 'kn' ? item.locationKn || kn?.location || item.location : item.location,
        displayDescription:
          lang === 'kn'
            ? item.descriptionKn || kn?.description || item.description
            : item.description,
      };
    });
  }, [events, lang]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(events.map((e) => e.category).filter(Boolean)));
    return ['All', ...unique];
  }, [events]);

  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : 'All';

  const filteredEvents = useMemo(() => {
    if (activeCategory === 'All') return localizedEvents;
    return localizedEvents.filter((e) => e.category === activeCategory);
  }, [localizedEvents, activeCategory]);

  const categoryLabel = (cat) => {
    if (cat === 'All') return t.allFilter;
    if (lang !== 'kn') return cat;
    const match = localizedEvents.find((e) => e.category === cat);
    return match?.displayCategory || cat;
  };

  return (
    <section id="festivals" className="section section-sand">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{t.kicker}</span>
          <h2>{t.title}</h2>
          <p className="section-lead">{t.lead}</p>
          <LotusDivider />
        </div>

        <div className="filter-pills" role="tablist" aria-label="Filter festivals by category">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              className={`filter-pill ${activeCategory === cat ? 'is-active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {categoryLabel(cat)}
            </button>
          ))}
        </div>

        <div className={`events-grid ${filteredEvents.length === 1 ? 'is-single' : ''}`}>
          {filteredEvents.map((event) => {
            const showReadMore = hasLongDescription(event.displayDescription);
            return (
              <article
                key={event.id}
                className={`event-card ${showReadMore ? 'is-clickable' : ''}`}
                onClick={() => showReadMore && setReadingFestival(event)}
              >
                <div className="event-media">
                  <CloudinaryImage
                    publicId={event.imagePublicId}
                    alt={event.displayTitle}
                    width={700}
                    height={440}
                    className="event-image"
                    fallbackTitle={event.displayCategory}
                    fallbackSubtitle="Cloudinary Festival Image"
                    variant={event.id}
                  />
                  <span className="event-badge">{event.displayCategory}</span>
                </div>
                <div className="event-body">
                  <h3>{event.displayTitle}</h3>
                  <div className="event-meta">
                    {event.displayDate && (
                      <span>
                        <Calendar size={14} /> {event.displayDate}
                      </span>
                    )}
                    {event.displayTime && (
                      <span>
                        <Clock size={14} /> {event.displayTime}
                      </span>
                    )}
                    {event.displayLocation && (
                      <span>
                        <MapPin size={14} /> {event.displayLocation}
                      </span>
                    )}
                  </div>
                  <p className="event-desc-clamped">{event.displayDescription}</p>
                  {showReadMore && (
                    <button
                      type="button"
                      className="festival-read-more-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReadingFestival(event);
                      }}
                    >
                      <BookOpen size={14} />
                      <span>{t.readMore}</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {readingFestival && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="festival-reader-title"
          onClick={() => setReadingFestival(null)}
        >
          <div
            className="modal-card festival-reader-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="festival-reader-media">
              <CloudinaryImage
                publicId={readingFestival.imagePublicId}
                alt={readingFestival.displayTitle}
                width={900}
                height={480}
                className="event-image"
                fallbackTitle={readingFestival.displayCategory}
                fallbackSubtitle="Cloudinary Festival Image"
                variant={readingFestival.id}
              />
              {readingFestival.displayCategory && (
                <span className="event-badge">{readingFestival.displayCategory}</span>
              )}
              <button
                type="button"
                className="festival-modal-close"
                aria-label={t.closeModal}
                onClick={() => setReadingFestival(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="festival-reader-body">
              <h3 id="festival-reader-title">{readingFestival.displayTitle}</h3>
              <div className="festival-reader-meta">
                {readingFestival.displayDate && (
                  <span>
                    <Calendar size={14} /> {readingFestival.displayDate}
                  </span>
                )}
                {readingFestival.displayTime && (
                  <span>
                    <Clock size={14} /> {readingFestival.displayTime}
                  </span>
                )}
                {readingFestival.displayLocation && (
                  <span>
                    <MapPin size={14} /> {readingFestival.displayLocation}
                  </span>
                )}
              </div>
              <div className="festival-reader-scroll">
                <p>{readingFestival.displayDescription}</p>
              </div>
              <div className="festival-reader-footer">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setReadingFestival(null)}
                >
                  {t.closeModal}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
