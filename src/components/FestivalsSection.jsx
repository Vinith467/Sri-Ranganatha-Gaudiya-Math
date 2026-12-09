import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { FESTIVALS_TRANSLATIONS_KN, UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

function hasLongDescription(text) {
  if (!text) return false;
  return text.trim().length > 120 || text.includes('\n');
}

function isEkadashiFestival(event) {
  const combined = `${event?.category || ''} ${event?.title || ''} ${event?.displayTitle || ''}`.toLowerCase();
  return combined.includes('ekadashi') || combined.includes('ಏಕಾದಶಿ');
}

function isFestivalLiveOnSite(event) {
  if (!event || event.isVisible === false) return false;
  const endDateStr = String(event.endDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(endDateStr)) {
    const now = new Date();
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    if (todayYmd > endDateStr) return false;
  }
  return true;
}

function getFestivalShareUrl(eventId, lang) {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.srgmutt.com';
  const params = new URLSearchParams();
  if (eventId) params.set('id', eventId);
  if (lang === 'kn') params.set('lang', 'kn');
  return `${origin}/api/festival-share?${params.toString()}`;
}

export function FestivalsSection({ events }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [expandedIds, setExpandedIds] = useState(() => {
    if (typeof window === 'undefined') return {};
    const sharedId = new URLSearchParams(window.location.search).get('festival');
    return sharedId ? { [sharedId]: true } : {};
  });
  const [copiedId, setCopiedId] = useState('');
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].festivalsSection;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sharedId = new URLSearchParams(window.location.search).get('festival');
    if (!sharedId) return;
    const cards = document.querySelectorAll('[data-festival-id]');
    const targetCard = Array.from(cards).find(
      (el) => el.getAttribute('data-festival-id') === sharedId
    );
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      document.getElementById('festivals')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [events]);

  const toggleExpanded = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleShareWhatsApp = (event) => {
    const shareUrl = getFestivalShareUrl(event.id, lang);
    const isEkadashi = isEkadashiFestival(event);
    const detailsLine = [event.displayDate, event.displayTime, event.displayLocation]
      .filter(Boolean)
      .join(' • ');
    const whyBlock = isEkadashi
      ? `✨ *${t.ekadashiWhyTitle}*\n${t.ekadashiWhyBody}`
      : `🙏 ${t.festivalShareInvite}`;
    const fullDescription = event.displayDescription
      ? `\n\n${event.displayDescription.trim()}`
      : '';

    const message = [
      `🙏 *${event.displayTitle}*`,
      detailsLine ? `📅 ${detailsLine}` : '',
      '',
      whyBlock + fullDescription,
      '',
      `🔗 ${t.readMorePrompt}`,
      shareUrl,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyShareLink = async (event) => {
    const shareUrl = getFestivalShareUrl(event.id, lang);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const area = document.createElement('textarea');
        area.value = shareUrl;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopiedId(event.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === event.id ? '' : prev));
      }, 2500);
    } catch {
      window.prompt('Copy festival link:', shareUrl);
    }
  };

  const orderedEvents = useMemo(() => {
    const withStatus = (events || []).map((item) => ({
      ...item,
      isCompleted: !isFestivalLiveOnSite(item),
    }));
    // Show active/new festivals first, followed by completed festivals (with grey photo & finish tick)
    return withStatus.sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted));
  }, [events]);

  const localizedEvents = useMemo(() => {
    return orderedEvents.map((item) => {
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
  }, [orderedEvents, lang]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(orderedEvents.map((e) => e.category).filter(Boolean)));
    return ['All', ...unique];
  }, [orderedEvents]);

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

        {filteredEvents.length === 0 ? (
          <div className="empty-events-box" style={{ textAlign: 'center' }}>
            <p>{t.noActiveFestivals}</p>
          </div>
        ) : (
        <div className="events-grid">
          {filteredEvents.map((event) => {
            const showReadMore = hasLongDescription(event.displayDescription);
            const isExpanded = Boolean(expandedIds[event.id]);
            const isCopied = copiedId === event.id;

            return (
              <article
                key={event.id}
                data-festival-id={event.id}
                className={`event-card ${event.isCompleted ? 'is-completed' : ''}`}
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
                  {event.isCompleted && (
                    <span className="festival-completed-stamp" aria-label={t.completedBadge}>
                      <CheckCircle2 size={15} />
                      <span>{t.completedBadge}</span>
                    </span>
                  )}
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
                  <p className={showReadMore && !isExpanded ? 'event-desc-clamped' : 'event-desc-full'}>
                    {event.displayDescription}
                  </p>
                  {showReadMore && (
                    <button
                      type="button"
                      className="festival-read-more-btn"
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpanded(event.id)}
                    >
                      <span>{isExpanded ? t.showLess : t.readMore}</span>
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                  )}

                  <div className="festival-share-bar">
                    <button
                      type="button"
                      className="festival-share-btn is-whatsapp"
                      onClick={() => handleShareWhatsApp(event)}
                    >
                      <MessageCircle size={14} />
                      <span>{t.shareWhatsApp}</span>
                    </button>
                    <button
                      type="button"
                      className={`festival-share-btn is-copy ${isCopied ? 'is-copied' : ''}`}
                      onClick={() => handleCopyShareLink(event)}
                    >
                      {isCopied ? <Check size={14} /> : <Link2 size={14} />}
                      <span>{isCopied ? t.linkCopied : t.copyLink}</span>
                    </button>
                  </div>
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
