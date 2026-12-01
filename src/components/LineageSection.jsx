import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/useLanguage';
import { DEFAULT_LINEAGE_ERAS, DEFAULT_LINEAGE_INTRO } from '../data/templeContent';
import { LINEAGE_TRANSLATIONS_KN } from '../data/translations';
import { CloudinaryImage } from './CloudinaryImage';
import { LotusDivider } from './SacredMotifs';

export function LineageSection({ eras = DEFAULT_LINEAGE_ERAS }) {
  const { lang } = useLanguage();
  const isKn = lang === 'kn';
  const intro = isKn ? LINEAGE_TRANSLATIONS_KN.intro : DEFAULT_LINEAGE_INTRO;

  return (
    <section id="lineage" className="section section-sand">
      <div className="container">
        <div className="section-header lineage-header">
          <span className="section-kicker">{intro.kicker}</span>
          <h2>{intro.title}</h2>
          <p className="section-lead lineage-lead">{intro.lead}</p>

          <div className="parampara-chain" aria-label="Spiritual Lineage Continuity">
            {intro.rootsChain.map((node, index) => (
              <React.Fragment key={node}>
                <span className="parampara-node">{node}</span>
                {index < intro.rootsChain.length - 1 && (
                  <ChevronRight size={15} className="parampara-arrow" aria-hidden="true" />
                )}
              </React.Fragment>
            ))}
          </div>

          <LotusDivider />
        </div>

        <div className="lineage-eras-list">
          {eras.map((era, index) => {
            const isReversed = index % 2 === 1;
            const knEra = isKn ? LINEAGE_TRANSLATIONS_KN.eras[era.id] : null;
            const title = knEra?.title || era.title;
            const periodLabel = knEra?.periodLabel || era.periodLabel;
            const imageTitle = knEra?.imageTitle || era.imageTitle;
            const imageSubtitle = knEra?.imageSubtitle || era.imageSubtitle;
            const points = knEra?.points || era.points;

            return (
              <article
                key={era.id}
                className={`lineage-era-card ${isReversed ? 'is-reversed' : ''}`}
              >
                <div className="lineage-era-media">
                  <div className="lineage-era-frame">
                    <CloudinaryImage
                      publicId={era.imagePublicId}
                      alt={era.imageAlt}
                      width={800}
                      height={620}
                      eager
                      className="lineage-era-image"
                      fallbackTitle={imageTitle}
                      fallbackSubtitle={imageSubtitle}
                      variant={era.id}
                    />
                  </div>
                </div>

                <div className="lineage-era-content">
                  <div className="era-meta-row">
                    <span className="era-number-badge">
                      {isKn ? `ಯುಗ ${era.eraNumber}` : `Era ${era.eraNumber}`}
                    </span>
                    <span className="era-period-tag">{periodLabel}</span>
                  </div>
                  <h3>{title}</h3>

                  <div className="era-points-list">
                    {points.map((point) => (
                      <div key={point.heading} className="era-point">
                        <h4>{point.heading}</h4>
                        <p>{point.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
