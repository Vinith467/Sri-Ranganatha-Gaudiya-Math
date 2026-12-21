const DEFAULT_EVENTS = {
  'dhanurmasa-padayatra': {
    title: 'Annual Dhanurmasa Tirupati Tirumala Maha Padayatra',
    titleKn: 'ವಾರ್ಷಿಕ ಧನುರ್ಮಾಸ ತಿರುಪತಿ ತಿರುಮಲ ಮಹಾ ಪಾದಯಾತ್ರೆ',
    dateLabel: 'Registration: Oct 1 – Nov 1',
    dateLabelKn: 'ನೋಂದಣಿ: ಅಕ್ಟೋಬರ್ 1 – ನವೆಂಬರ್ 1',
    timeLabel: 'Deeksha: Nov 1 • Sriranga Pavana Padayatra Samiti',
    timeLabelKn: 'ದೀಕ್ಷೆ: ನವೆಂಬರ್ 1 • ಶ್ರೀರಂಗ ಪಾವನ ಪಾದಯಾತ್ರಾ ಸಮಿತಿ',
    location: 'Sri Ranganatha Gaudiya Mutt, Hesaraghatta, Bengaluru',
    locationKn: 'ಶ್ರೀ ರಂಗನಾಥ ಗೌಡೀಯ ಮಠ, ಹೆಸರಘಟ್ಟ, ಬೆಂಗಳೂರು',
    description:
      'Walk of Devotion towards Liberation conducted by Sriranga Pavana Padayatra Seva Samiti. Review the Declaration Letter and submit your online Padayatra application.',
    descriptionKn:
      'ಶ್ರೀರಂಗ ಪಾವನ ಪಾದಯಾತ್ರಾ ಸೇವಾ ಸಮಿತಿಯ ವತಿಯಿಂದ ಆಯೋಜಿಸಲಾದ ಮುಕ್ತಿಯತ್ತ ಭಕ್ತಿಯ ನಡಿಗೆ. ಘೋಷಣಾ ಪತ್ರವನ್ನು ಓದಿ ಆನ್‌ಲೈನ್ ಪಾದಯಾತ್ರೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    imagePublicId: 'sri-ranganatha-gaudiya-math/event-padayatra',
  },
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readFirestoreString(fields, key) {
  return fields?.[key]?.stringValue || '';
}

function buildOgImageUrl(imagePublicId, origin) {
  const cloudName = process.env.VITE_CLOUDINARY_CLOUD_NAME || '';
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

  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }

  if (raw.startsWith('/')) {
    return `${origin}${raw}`;
  }

  if (raw && cloudName && !raw.includes('event-padayatra')) {
    const cleanId = raw.replace(/^\/+/, '');
    return `https://res.cloudinary.com/${cloudName}/image/upload/f_jpg,q_auto:good,w_1200,h_630,c_fill,g_auto/${cleanId}`;
  }

  return `${origin}/images/logo.png`;
}

export default async function handler(req, res) {
  const id = String(req.query?.id || '').trim();
  const lang = req.query?.lang === 'kn' ? 'kn' : 'en';

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.srgmutt.com';
  const origin = `${proto}://${host}`;

  let event = null;

  if (id) {
    const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'sri-ranganatha-gaudiya-math';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/events/${encodeURIComponent(id)}`;
      const response = await fetch(firestoreUrl, { signal: controller.signal });
      if (response.ok) {
        const doc = await response.json();
        const f = doc.fields || {};
        event = {
          id,
          title: readFirestoreString(f, 'title'),
          titleKn: readFirestoreString(f, 'titleKn'),
          dateLabel: readFirestoreString(f, 'dateLabel'),
          dateLabelKn: readFirestoreString(f, 'dateLabelKn'),
          timeLabel: readFirestoreString(f, 'timeLabel'),
          timeLabelKn: readFirestoreString(f, 'timeLabelKn'),
          location: readFirestoreString(f, 'location'),
          locationKn: readFirestoreString(f, 'locationKn'),
          description: readFirestoreString(f, 'description'),
          descriptionKn: readFirestoreString(f, 'descriptionKn'),
          imagePublicId: readFirestoreString(f, 'imagePublicId'),
        };
      }
    } catch {
      // Fallback to default copy or query params below
    } finally {
      clearTimeout(timeout);
    }
  }

  if (!event && DEFAULT_EVENTS[id]) {
    event = { ...DEFAULT_EVENTS[id], id };
  }

  const title =
    (lang === 'kn' ? event?.titleKn : event?.title) ||
    event?.title ||
    String(req.query?.title || 'Upcoming Events • Sri Ranganatha Gaudiya Mutt');
  const dateLabel =
    (lang === 'kn' ? event?.dateLabelKn : event?.dateLabel) || event?.dateLabel || '';
  const timeLabel =
    (lang === 'kn' ? event?.timeLabelKn : event?.timeLabel) || event?.timeLabel || '';
  const location =
    (lang === 'kn' ? event?.locationKn : event?.location) || event?.location || '';
  const description =
    (lang === 'kn' ? event?.descriptionKn : event?.description) || event?.description || '';

  const metaParts = [dateLabel, timeLabel, location].filter(Boolean).join(' • ');
  const storySnippet = description ? description.replace(/\s+/g, ' ').slice(0, 160) : '';
  const ogDescription = `${metaParts ? `${metaParts} — ` : ''}${
    storySnippet ||
    (lang === 'kn'
      ? 'ಶ್ರೀ ರಂಗನಾಥ ಗೌಡೀಯ ಮಠದ ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮದ ವಿವರಗಳು ಮತ್ತು ನೋಂದಣಿ.'
      : 'Join Sri Ranganatha Gaudiya Mutt for this auspicious event, devotion, and registration details.')
  }`;

  const ogTitle = `${title} • Sri Ranganatha Gaudiya Mutt`;
  const ogImage = buildOgImageUrl(event?.imagePublicId, origin);
  const ogImageType = ogImage.includes('f_jpg') || /\.jpe?g(\?|$)/i.test(ogImage)
    ? 'image/jpeg'
    : /\.png(\?|$)/i.test(ogImage)
      ? 'image/png'
      : '';
  const shareUrl = `${origin}/api/event-share${
    id ? `?id=${encodeURIComponent(id)}${lang === 'kn' ? '&lang=kn' : ''}` : ''
  }`;
  const destinationUrl = `${origin}/${id ? `?event=${encodeURIComponent(id)}` : ''}#events`;

  const ua = String(req.headers['user-agent'] || '');
  const isCrawlerBot =
    /(facebookexternalhit|Facebot|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot)/i.test(
      ua
    ) ||
    (/WhatsApp/i.test(ua) && !/AppleWebKit|Chrome|Safari|Firefox|Edg/i.test(ua));

  res.setHeader('Vary', 'User-Agent');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');

  if (!isCrawlerBot) {
    res.writeHead(302, { Location: destinationUrl });
    res.end();
    return;
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  res.status(200).send(`<!doctype html>
<html lang="${lang === 'kn' ? 'kn' : 'en'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(ogTitle)}</title>
    <meta name="description" content="${escapeHtml(ogDescription)}" />
    <meta property="og:site_name" content="Sri Ranganatha Gaudiya Mutt" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeHtml(shareUrl)}" />
    <meta property="og:title" content="${escapeHtml(ogTitle)}" />
    <meta property="og:description" content="${escapeHtml(ogDescription)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />${
      ogImageType ? `\n    <meta property="og:image:type" content="${ogImageType}" />` : ''
    }
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  </head>
  <body>
    <script>window.location.replace(${JSON.stringify(destinationUrl)});</script>
    <noscript><p><a href="${escapeHtml(destinationUrl)}">${escapeHtml(title)}</a></p></noscript>
  </body>
</html>`);
}
