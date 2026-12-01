import React from 'react';
import { useLanguage } from '../context/useLanguage';
import { GALLERY_TRANSLATIONS_KN, UI_TRANSLATIONS } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

export function GallerySection({ gallery }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].gallerySection;

  return (
    <section id="gallery" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{t.kicker}</span>
          <h2>{t.title}</h2>
          <p className="section-lead">{t.lead}</p>
          <LotusDivider />
        </div>

        <div className="gallery-grid">
          {gallery.map((item) => {
            const kn = lang === 'kn' ? GALLERY_TRANSLATIONS_KN[item.id] : null;
            const title = kn?.title || item.title;
            const caption = kn?.caption || item.caption;
            return (
              <figure key={item.id} className={`gallery-item gallery-${item.aspect || 'square'}`}>
                <CloudinaryImage
                  publicId={item.publicId}
                  alt={title}
                  width={800}
                  height={800}
                  className="gallery-image"
                  fallbackTitle={title}
                  fallbackSubtitle={caption}
                  variant={item.id}
                />
                <figcaption className="gallery-caption">
                  <strong>{title}</strong>
                  <span>{caption}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
