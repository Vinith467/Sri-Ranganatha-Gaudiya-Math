import React, { useMemo, useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { FESTIVALS_TRANSLATIONS_KN, UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

export function FestivalsSection({ events }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].festivalsSection;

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

        <div className="events-grid">
          {filteredEvents.map((event) => (
            <article key={event.id} className="event-card">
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
                <p>{event.displayDescription}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
