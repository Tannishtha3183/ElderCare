"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  isSupportedLanguage,
  LANGUAGE_MAP,
  translate,
  type LanguageCode,
  type TranslationKey,
} from "@/lib/i18n";

interface LanguageContextValue {
  lang: LanguageCode;
  dir: "ltr" | "rtl";
  setLang: (code: LanguageCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  dir: "ltr",
  setLang: () => {},
  t: (key, vars) => translate("en", key, vars),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("eldercare_lang");
      if (isSupportedLanguage(saved)) {
        setLangState(saved);
        document.documentElement.lang = saved;
        document.documentElement.dir = LANGUAGE_MAP[saved].dir;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = useCallback((code: LanguageCode) => {
    setLangState(code);
    document.documentElement.lang = code;
    document.documentElement.dir = LANGUAGE_MAP[code].dir;
    try {
      localStorage.setItem("eldercare_lang", code);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, dir: LANGUAGE_MAP[lang].dir, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
