import React from 'react';
import { Flower2, BookMarked, Utensils, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { SEVA_TRANSLATIONS_KN, UI_TRANSLATIONS } from '../data/translations';
import { LotusDivider } from './SacredMotifs';

const SEVA_ICONS = {
  annadan: Utensils,
  'pushpa-bhoga': Flower2,
  grantha: BookMarked,
};

export function SevaSection({ sevaOptions }) {
  const { lang } = useLanguage();
  const t = UI_TRANSLATIONS[lang].sevaSection;

  return (
    <section id="seva" className="section section-maroon">
      <div className="container">
        <div className="section-header section-header-light">
          <span className="section-kicker">{t.kicker}</span>
          <h2>{t.title}</h2>
          <p className="section-lead">{t.lead}</p>
          <LotusDivider />
        </div>

        <div className="seva-grid">
          {sevaOptions.map((seva) => {
            const Icon = SEVA_ICONS[seva.id] || Flower2;
            const kn = lang === 'kn' ? SEVA_TRANSLATIONS_KN[seva.id] : null;
            return (
              <article key={seva.id} className="seva-card">
                <div className="seva-icon-row">
                  <div className="seva-icon-badge">
                    <Icon size={22} />
                  </div>
                  <span className="seva-tag">{kn?.suggestedLabel || seva.suggestedLabel}</span>
                </div>
                <h3>{kn?.title || seva.title}</h3>
                <p className="seva-subtitle">{kn?.subtitle || seva.subtitle}</p>
                <p className="seva-desc">{kn?.description || seva.description}</p>
                <a href="#visit" className="seva-link">
                  {t.inquireLink} <ArrowRight size={15} />
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
