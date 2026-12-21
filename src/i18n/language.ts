export type Language = "zh" | "en";

const KEY = "rvl-language";

// Storage can throw (cookies blocked, some private modes): then the URL and the
// browser's language decide, and nothing is remembered.
export function getPreferredLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(KEY);
  } catch {
    // fall through to the browser preference
  }
  if (saved === "zh" || saved === "en") return saved;
  return window.navigator.languages.some((language) => language.startsWith("zh"))
    ? "zh"
    : "en";
}

export function rememberLanguage(language: Language) {
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    // not remembered; the URL still carries the language
  }
}
