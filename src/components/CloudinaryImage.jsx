import React, { useState } from 'react';
import { getCloudinaryUrl } from '../lib/cloudinary';
import { TempleArchIllustration } from './SacredMotifs';

/**
 * Renders a Cloudinary-optimized image (or local /images/* asset) when available.
 * If neither loads, tries fallbackSrc before rendering a temple-themed SVG placeholder.
 */
export function CloudinaryImage({
  publicId,
  alt,
  width = 900,
  height = 700,
  className = '',
  priority = false,
  eager = false,
  fallbackSrc,
  fallbackTitle,
  fallbackSubtitle,
  variant = 'arch',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const resolvedUrl = getCloudinaryUrl(publicId, { width, height, crop: 'fill' });
  const activeSrc =
    resolvedUrl && failedSrc !== resolvedUrl ? resolvedUrl : fallbackSrc || null;

  if (!activeSrc || failedSrc === activeSrc) {
    return (
      <div className={`cloudinary-fallback ${className}`} role="img" aria-label={alt}>
        <TempleArchIllustration variant={variant} />
        <div className="cloudinary-fallback-caption">
          <span className="cloudinary-fallback-badge">Cloudinary Ready</span>
          {fallbackTitle && <h4>{fallbackTitle}</h4>}
          {fallbackSubtitle && <p>{fallbackSubtitle}</p>}
        </div>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={priority || eager ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={() => setFailedSrc(activeSrc)}
      className={className}
    />
  );
}
