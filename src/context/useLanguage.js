import { createContext, useContext } from 'react';

export const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  isKannada: false,
});

export function useLanguage() {
  return useContext(LanguageContext);
}
