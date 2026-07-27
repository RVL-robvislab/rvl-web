import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import zh from "./locales/zh.json";

const savedLanguage =
  typeof window !== "undefined" ? window.localStorage.getItem("rvl-language") : null;
const language = savedLanguage === "en" ? "en" : "zh";

void i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: zh },
    en: { translation: en },
  },
  lng: language,
  fallbackLng: "zh",
  interpolation: { escapeValue: false },
});

function syncLanguage(current: string) {
  const resolved = current === "en" ? "en" : "zh";
  document.documentElement.lang = resolved === "zh" ? "zh-Hant" : "en";
  window.localStorage.setItem("rvl-language", resolved);
}

syncLanguage(language);
i18n.on("languageChanged", syncLanguage);

export default i18n;
