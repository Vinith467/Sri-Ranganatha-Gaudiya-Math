const DEFAULT_FESTIVALS = {
  'sunday-satsang': {
    title: 'Weekly Sunday Bhagavatam Satsang & Maha-Prasadam',
    category: 'Satsang',
    dateLabel: 'Every Sunday',
    timeLabel: '5:30 PM – 8:30 PM',
    location: 'Main Kirtan Hall',
    description:
      'Evening Harinam Sankirtan, Sri Gaura Arati, illuminating discourse on Srimad Bhagavatam, and community Maha-Prasadam feast.',
  },
  ekadashi: {
    title: 'Shuddha Ekadashi Vrata & Akhanda Harinam',
    category: 'Ekadashi',
    dateLabel: 'Twice Monthly (11th Lunar Day)',
    timeLabel: 'Morning & Evening Sessions',
    location: 'Temple Sanctum',
    description:
      'Observance of Ekadashi with heightened Nama-japa, Ekadashi Mahatmya reading, and deep evening kirtan.',
  },
  mahotsav: {
    title: 'Sri Gaura Purnima & Annual Mutt Mahotsav',
    category: 'Mahotsav',
    dateLabel: 'Upcoming Festival Calendar',
    timeLabel: 'Full Day Abhisheka & Feast',
    location: 'Sri Ranganatha Gaudiya Mutt',
    description:
      'Grand Maha-Abhisheka, pushpanjali, kirtan mela, and special discourses by senior Vaishnava sannyasis.',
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

  if (raw && cloudName && !raw.includes('festival-banner')) {
    const cleanId = raw.replace(/^\/+/, '');
    return `https://res.cloudinary.com/${cloudName}/image/upload/f_jpg,q_auto:good,w_1200,h_630,c_fill,g_auto/${cleanId}`;
  }

  return `${origin}/images/logo.png`;
}

function isEkadashiFestival(festival) {
  const combined = `${festival?.category || ''} ${festival?.title || ''} ${festival?.titleKn || ''}`.toLowerCase();
  return combined.includes('ekadashi') || combined.includes('ಏಕಾದಶಿ');
}

export default async function handler(req, res) {
  const id = String(req.query?.id || '').trim();
  const lang = req.query?.lang === 'kn' ? 'kn' : 'en';

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.srgmutt.com';
  const origin = `${proto}://${host}`;

  let festival = DEFAULT_FESTIVALS[id] ? { ...DEFAULT_FESTIVALS[id], id } : null;

  if (id && !festival) {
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
        festival = {
          id,
          title: readFirestoreString(f, 'title'),
          titleKn: readFirestoreString(f, 'titleKn'),
          category: readFirestoreString(f, 'category'),
          categoryKn: readFirestoreString(f, 'categoryKn'),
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
      // Fallback to query params / default copy below
    } finally {
      clearTimeout(timeout);
    }
  }

  const title =
    (lang === 'kn' ? festival?.titleKn : festival?.title) ||
    festival?.title ||
    String(req.query?.title || 'Festivals & Ekadashi • Sri Ranganatha Gaudiya Mutt');
  const dateLabel =
    (lang === 'kn' ? festival?.dateLabelKn : festival?.dateLabel) || festival?.dateLabel || '';
  const timeLabel =
    (lang === 'kn' ? festival?.timeLabelKn : festival?.timeLabel) || festival?.timeLabel || '';
  const location =
    (lang === 'kn' ? festival?.locationKn : festival?.location) || festival?.location || '';
  const description =
    (lang === 'kn' ? festival?.descriptionKn : festival?.description) ||
    festival?.description ||
    '';

  const isEkadashi = isEkadashiFestival(festival || { title });
  const ekadashiWhy =
    lang === 'kn'
      ? 'ಏಕಾದಶಿ ವ್ರತ ಆಚರಣೆ ಏಕೆ? ಭಕ್ತಿ, ಉಪವಾಸ ಮತ್ತು ಹರಿನಾಮ ಜಪದೊಂದಿಗೆ ಏಕಾದಶಿ ಆಚರಿಸುವುದರಿಂದ ಮನಸ್ಸು ಶುದ್ಧವಾಗಿ ಭಗವಂತನ ಕೃಪೆ ಮತ್ತು ಸಾಮೀಪ್ಯ ಲಭಿಸುತ್ತದೆ.'
      : 'Why observe Ekadashi? Observing Ekadashi with fasting, Nama-japa & devotion purifies the heart, removes sins, and brings us closer to Lord Sri Krishna.';

  const metaParts = [dateLabel, timeLabel, location].filter(Boolean).join(' • ');
  const storySnippet = description ? description.replace(/\s+/g, ' ').slice(0, 150) : '';
  const ogDescription = isEkadashi
    ? `${ekadashiWhy}${metaParts ? ` | ${metaParts}` : ''}${storySnippet ? ` — ${storySnippet}` : ''}`
    : `${metaParts ? `${metaParts} — ` : ''}${storySnippet || 'Join Sri Ranganatha Gaudiya Mutt for devotion, Harinam Sankirtan, and sacred prasadam.'}`;

  const ogTitle = `${title} • Sri Ranganatha Gaudiya Mutt`;
  const ogImage = buildOgImageUrl(festival?.imagePublicId, origin);
  const shareUrl = `${origin}/api/festival-share${
    id ? `?id=${encodeURIComponent(id)}${lang === 'kn' ? '&lang=kn' : ''}` : ''
  }`;
  const destinationUrl = `${origin}/${
    id ? `?festival=${encodeURIComponent(id)}` : ''
  }#festivals`;

  const ua = String(req.headers['user-agent'] || '');
  const isSocialCrawler =
    /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot/i.test(
      ua
    );

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');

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
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    ${
      isSocialCrawler
        ? ''
        : `<meta http-equiv="refresh" content="0;url=${escapeHtml(destinationUrl)}" />`
    }
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;background:#faf4ea;color:#3d1612;display:grid;place-items:center;min-height:100vh;padding:24px;text-align:center;">
    <main style="max-width:520px;background:#fff;border:1px solid #e6d6bd;border-radius:16px;padding:24px;">
      <h1 style="font-size:1.4rem;margin:0 0 10px;">${escapeHtml(title)}</h1>
      <p style="font-size:0.95rem;line-height:1.55;margin:0 0 18px;">${escapeHtml(ogDescription)}</p>
      <a href="${escapeHtml(
        destinationUrl
      )}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#6e1d21;color:#fff8ed;text-decoration:none;font-weight:600;">Open in Sri Ranganatha Gaudiya Mutt</a>
    </main>
    ${
      isSocialCrawler
        ? ''
        : `<script>window.location.replace(${JSON.stringify(destinationUrl)});</script>`
    }
  </body>
</html>`);
}
