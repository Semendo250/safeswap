import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import SW from './sw';
import SW_EXTRA from './sw.extra';

const DICT = { ...SW, ...SW_EXTRA };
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

  const t = useCallback(
    (s, vars) => {
      let out = lang === 'sw' ? DICT[s] || s : s;
      if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
      return out;
    },
    [lang]
  );

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useT() {
  return useContext(Ctx);
}