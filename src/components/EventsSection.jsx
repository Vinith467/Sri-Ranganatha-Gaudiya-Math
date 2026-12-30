import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  Clock,
  Crown,
  Gift,
  Link2,
  MapPin,
  Maximize2,
  Medal,
  MessageCircle,
  Navigation,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { UI_TRANSLATIONS } from '../data/translations';
import { formatInrAmount } from '../lib/razorpay';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

function getEventShareUrl(eventId, lang) {
  let origin = 'https://www.srgmutt.com';
  if (typeof window !== 'undefined' && window.location?.origin) {
    // Use canonical www host to avoid a 308 redirect that can break preview crawlers
    origin =
      window.location.hostname === 'srgmutt.com'
        ? 'https://www.srgmutt.com'
        : window.location.origin;
  }
  const params = new URLSearchParams();
  if (eventId) params.set('id', eventId);
  if (lang === 'kn') params.set('lang', 'kn');
  return `${origin}/api/event-share?${params.toString()}`;
}

function getEventThumbnailUrl(imagePublicId) {
  const raw = String(imagePublicId || '').trim();
  if (raw.startsWith('https://res.cloudinary.com/') && raw.includes('/image/upload/')) {
    if (/\/image\/upload\/v\d+\//.test(raw)) {
      return raw.replace(
        '/image/upload/',
        '/image/upload/f_jpg,q_auto:good,w_1200,h_630,c_fill,g_auto/'
      );
    }
    return raw;
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  return '';
}

function buildEventShareMessage(details, t, shareUrl) {
  const cleanTitle = String(details.title || '').trim();
  const cleanDate = String(details.dateLabel || '').trim();
  const cleanTime = String(details.timeLabel || '').trim();
  const cleanLocation = String(details.location || '').trim();
  const cleanDescription = String(details.description || '').trim();
  const scheduleLine = [cleanDate, cleanTime].filter(Boolean).join(' • ');
  const prompt = details.isOpen ? t.shareRegisterPrompt : t.shareViewPrompt;

  return [
    `*${cleanTitle}*`,
    scheduleLine ? `${t.shareDateLabel} ${scheduleLine}` : '',
    cleanLocation ? `${t.shareVenueLabel} ${cleanLocation}` : '',
    '',
    t.shareInvite + (cleanDescription ? `\n\n${cleanDescription}` : ''),
    '',
    prompt,
    shareUrl,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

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

function getYouTubeEmbedUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const match = raw.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return match?.[1]
    ? `https://www.youtube.com/embed/${match[1]}?autoplay=1&rel=0`
    : '';
}

function EventVideoModal({ video, onClose }) {
  const mediaContainerRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!video?.url) return null;

  const ytEmbedUrl = getYouTubeEmbedUrl(video.url);

  const handleFullscreen = () => {
    const el = mediaContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  };

  return (
    <div
      className="event-video-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={video.title || 'Event video'}
      onClick={onClose}
    >
      <div
        className="event-video-modal-shell"
        ref={mediaContainerRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="event-video-modal-bar">
          <strong>{video.title || 'Event Highlights'}</strong>
          <div className="event-video-modal-actions">
            <button
              type="button"
              className="event-video-icon-btn"
              onClick={handleFullscreen}
              aria-label="Toggle full screen"
              title="Full screen"
            >
              <Maximize2 size={18} />
            </button>
            <button
              type="button"
              className="event-video-icon-btn"
              onClick={onClose}
              aria-label="Close video"
              title="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="event-video-modal-body">
          {ytEmbedUrl ? (
            <iframe
              src={ytEmbedUrl}
              title={video.title || 'Event video'}
              className="event-video-player"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          ) : (
            <video
              src={video.url}
              className="event-video-player"
              controls
              autoPlay
              playsInline
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function EventsSection({ events = [], onSelectEvent, onOpenRoute }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].eventsSection;
  const [copiedId, setCopiedId] = useState('');
  const [activeVideo, setActiveVideo] = useState(null);
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const isSingle = events.length === 1;
  const anyHasSponsors = events.some(
    (evt) => Array.isArray(evt.topSponsors) && evt.topSponsors.length > 0
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sharedId = new URLSearchParams(window.location.search).get('event');
    if (!sharedId) return;
    const cards = document.querySelectorAll('[data-event-id]');
    const targetCard = Array.from(cards).find(
      (el) => el.getAttribute('data-event-id') === sharedId
    );
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [events]);

  const handleShareWhatsApp = (e, details) => {
    e.stopPropagation();
    const shareUrl = getEventShareUrl(details.id, lang);
    const message = buildEventShareMessage(details, t, shareUrl);
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async (e, details) => {
    e.stopPropagation();
    const shareUrl = getEventShareUrl(details.id, lang);
    const message = buildEventShareMessage(details, t, shareUrl);
    const cleanTitle = String(details.title || '').trim();

    try {
      const thumbUrl = getEventThumbnailUrl(details.imagePublicId);
      if (thumbUrl && typeof navigator.canShare === 'function') {
        try {
          const res = await fetch(thumbUrl);
          if (res.ok) {
            const blob = await res.blob();
            const ext = blob.type.includes('png') ? 'png' : 'jpg';
            const file = new File([blob], `event-${details.id || 'share'}.${ext}`, {
              type: blob.type || 'image/jpeg',
            });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                files: [file],
                title: cleanTitle,
                text: message,
              });
              return;
            }
          }
        } catch {
          // Fall through to link-only native share
        }
      }

      await navigator.share({
        title: cleanTitle,
        text: message.replace(`\n${shareUrl}`, ''),
        url: shareUrl,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        handleCopyShareLink(e, details);
      }
    }
  };

  const handleCopyShareLink = async (e, details) => {
    e.stopPropagation();
    const shareUrl = getEventShareUrl(details.id, lang);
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
      setCopiedId(details.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === details.id ? '' : prev));
      }, 2500);
    } catch {
      window.prompt('Copy event link:', shareUrl);
    }
  };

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
              const isCopied = copiedId === evt.id;
              const shareDetails = {
                id: evt.id,
                title,
                description,
                dateLabel,
                timeLabel,
                location,
                imagePublicId: evt.imagePublicId,
                isOpen,
              };

              const eventCard = (
                <article
                  key={hasEventSponsors ? undefined : evt.id}
                  data-event-id={evt.id}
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
                      {evt.paymentEnabled && Number(evt.registrationFee) > 0 && (
                        <span className="event-fee-badge-inline">
                          {lang === 'kn' ? 'ಶುಲ್ಕ' : 'Fee'}: {formatInrAmount(evt.registrationFee)}
                        </span>
                      )}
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

                      {evt.videoUrl && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm event-video-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveVideo({ url: evt.videoUrl, title });
                          }}
                        >
                          <Play size={14} /> {lang === 'kn' ? 'ವಿಡಿಯೋ ನೋಡಿ' : 'Watch Video'}
                        </button>
                      )}
                    </div>

                    <div className="festival-share-bar event-share-bar">
                      <button
                        type="button"
                        className="festival-share-btn is-whatsapp"
                        onClick={(e) => handleShareWhatsApp(e, shareDetails)}
                      >
                        <MessageCircle size={14} />
                        <span>{t.shareWhatsApp}</span>
                      </button>
                      {canNativeShare && (
                        <button
                          type="button"
                          className="festival-share-btn is-share"
                          onClick={(e) => handleNativeShare(e, shareDetails)}
                        >
                          <Share2 size={14} />
                          <span>{t.shareMore}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className={`festival-share-btn is-copy ${isCopied ? 'is-copied' : ''}`}
                        onClick={(e) => handleCopyShareLink(e, shareDetails)}
                      >
                        {isCopied ? <Check size={14} /> : <Link2 size={14} />}
                        <span>{isCopied ? t.linkCopied : t.copyLink}</span>
                      </button>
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

      {activeVideo && (
        <EventVideoModal
          video={activeVideo}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </section>
  );
}
