import { useLocation } from "react-router-dom";
import type { Language } from "./language";
import { useLanguage } from "./useLanguage";

export function localizePath(language: Language, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `/${language}${normalized === "/" ? "/" : normalized}`;
}

export function useLocalizedPath() {
  const language = useLanguage();
  return (path: string) => localizePath(language, path);
}

export function useLanguageSwitchPaths(): Record<Language, string> {
  const location = useLocation();
  const path = location.pathname.replace(/^\/(?:zh|en)/, "") || "/";
  const suffix = `${location.search}${location.hash}`;
  return {
    zh: `${localizePath("zh", path)}${suffix}`,
    en: `${localizePath("en", path)}${suffix}`,
  };
}
