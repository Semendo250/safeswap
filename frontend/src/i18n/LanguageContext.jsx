import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import SW from './sw';

const KEY = 'sw_lang';
const Ctx = createContext({ lang: 'en', setLang: () => {}, t: (s) => s });

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'sw' ? 'sw' : 'en';
    } catch (e) {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'sw' ? 'sw' : 'en';
    try {
      localStorage.setItem(KEY, lang);
    } catch (e) {
      // ignore
    }
  }, [lang]);

  const t = useCallback((s) => (lang === 'sw' ? SW[s] || s : s), [lang]);

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useT() {
  return useContext(Ctx);
}