# Sri Ranganatha Gaudiya Mutt Website

React + Vite landing page configured for **Firebase** (Firestore + Auth) and **Cloudinary** image delivery.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your Firebase and Cloudinary keys:
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
   - `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`
2. Run locally:
   ```bash
   npm install
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Firestore Collections (Optional until connected)

When Firebase is configured, `src/services/templeService.js` reads from:
- `site_config/landing`: temple info, address, timings, quote, and hero image `heroImagePublicId`.
- `darshan_schedule`: documents with `{ time, minutesFromMidnight, ritual, note, period }`.
- `events`: documents with `{ title, category, dateLabel, timeLabel, location, description, imagePublicId }`.
- `seva_options`: documents with `{ title, subtitle, description, suggestedLabel }`.
- `gallery`: documents with `{ title, caption, publicId, aspect }`.

Until Firebase and Cloudinary credentials are provided, the landing page automatically displays built-in fallback data and artistic placeholders.
