import React, { useEffect, useState } from 'react';
import { LanguageContext } from './useLanguage';

const STORAGE_KEY = 'srgm_language';

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'kn' ? 'kn' : 'en';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang === 'kn' ? 'kn' : 'en';
    }
  }, [lang]);

  const toggleLang = () => setLang((prev) => (prev === 'en' ? 'kn' : 'en'));

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        isKannada: lang === 'kn',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
