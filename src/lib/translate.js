/**
 * Translates English text to Kannada using public translation endpoints
 * so admins can auto-populate Kannada event fields and review before saving.
 */
export async function translateEnglishToKannada(text) {
  const input = String(text || '').trim();
  if (!input) return '';

  // 1. Primary: Google Translate public client=gtx endpoint
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=kn&dt=t&q=${encodeURIComponent(input)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('');
        if (joined.trim()) return joined.trim();
      }
    }
  } catch {
    // Fall through to backup endpoint
  }

  // 2. Fallback: MyMemory public translation API
  try {
    const backupUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=en|kn`;
    const res = await fetch(backupUrl);
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      if (translated && typeof translated === 'string') {
        return translated.trim();
      }
    }
  } catch {
    // Both failed
  }

  throw new Error('Could not reach translation service. Please type Kannada text manually.');
}
