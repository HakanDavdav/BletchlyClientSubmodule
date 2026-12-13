import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import tr from './locales/tr.json';
import ja from './locales/ja.json';
import hi from './locales/hi.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import ar from './locales/ar.json';

// Aktif dil <html lang> üzerinde tutulur; Arapça metin yönü index.css'teki :lang(ar) kuralına bağlıdır. init sırasında da tetiklenir.
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      tr: { translation: tr },
      ja: { translation: ja },
      hi: { translation: hi },
      de: { translation: de },
      fr: { translation: fr },
      ar: { translation: ar },
    },
    fallbackLng: 'en',
    load: 'languageOnly',
    debug: false,
    interpolation: {
      escapeValue: false,
    }
  });

export default i18n;
