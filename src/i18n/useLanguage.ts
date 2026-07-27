import { useTranslation } from "react-i18next";

export function useLanguage(): "zh" | "en" {
  const { i18n } = useTranslation();
  return i18n.resolvedLanguage === "en" ? "en" : "zh";
}
