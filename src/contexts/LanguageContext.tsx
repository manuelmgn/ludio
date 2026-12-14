"use client"

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react"
import gl from "../dictionaries/gl.json"
import pt from "../dictionaries/pt.json"

export type Language = "gl" | "pt"
type Dictionary = Record<string, string>

interface LanguageContextType {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string) => string
}

const dictionaries: Record<Language, Dictionary> = {
  gl,
  pt,
}

const STORAGE_KEY = "dex_lang"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

function isValidLanguage(value: string | null): value is Language {
  return value === "gl" || value === "pt"
}

function writeLanguageCookie(lang: Language) {
  if (typeof document === "undefined") return
  document.cookie = `${STORAGE_KEY}=${lang}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`
}

let listeners: Array<() => void> = []

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners = [...listeners, listener]
  return () => {
    listeners = listeners.filter((l) => l !== listener)
  }
}

function getSnapshot(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isValidLanguage(stored)) {
    return stored
  }
  const browserLang = navigator.language.startsWith("pt") ? "pt" : "gl"
  return browserLang
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

interface LanguageProviderProps {
  children: React.ReactNode
  initialLanguage?: Language
}

export function LanguageProvider({
  children,
  initialLanguage = "gl",
}: LanguageProviderProps) {
  const getServerSnapshot = useCallback(() => initialLanguage, [initialLanguage])
  const language = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  useEffect(() => {
    document.documentElement.lang = language
    writeLanguageCookie(language)
  }, [language])

  const setLanguage = useCallback((lang: Language) => {
    localStorage.setItem(STORAGE_KEY, lang)
    writeLanguageCookie(lang)
    document.documentElement.lang = lang
    emitChange()
  }, [])

  const t = useCallback(
    (key: string): string => {
      const currentDict = dictionaries[language]
      if (key in currentDict) {
        return currentDict[key]
      }
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[i18n] Missing key "${key}" for language "${language}"`)
      }
      return key
    },
    [language]
  )

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider")
  }
  return context
}
