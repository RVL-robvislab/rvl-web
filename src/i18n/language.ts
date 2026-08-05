export type Language = "zh" | "en";

export function getPreferredLanguage(): Language {
  const saved = window.localStorage.getItem("rvl-language");
  if (saved === "zh" || saved === "en") return saved;
  return window.navigator.languages.some((language) => language.startsWith("zh"))
    ? "zh"
    : "en";
}
