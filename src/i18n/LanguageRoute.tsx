import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { isContentRoute } from "../routes";
import NotFound from "../pages/NotFound/NotFound";
import { getPreferredLanguage } from "./language";

export function LanguageRedirect() {
  const location = useLocation();
  const language = getPreferredLanguage();
  return (
    <Navigate
      replace
      to={`/${language}${location.pathname}${location.search}${location.hash}`}
    />
  );
}

/** A short link: sends the visitor to `to` in their preferred language. */
export function Alias({ to }: { to: string }) {
  const location = useLocation();
  return (
    <Navigate
      replace
      to={`/${getPreferredLanguage()}${to}${location.search}${location.hash}`}
    />
  );
}

export default function LanguageRoute() {
  const { i18n } = useTranslation();
  const { lang } = useParams();
  const location = useLocation();
  const language = lang === "zh" || lang === "en" ? lang : null;
  const [activeLanguage, setActiveLanguage] = useState(i18n.resolvedLanguage);

  useEffect(() => {
    if (!language) return;
    let cancelled = false;
    void i18n.changeLanguage(language).then(() => {
      if (!cancelled) setActiveLanguage(language);
    });
    document.documentElement.lang = language === "zh" ? "zh-Hant" : "en";
    window.localStorage.setItem("rvl-language", language);

    const languageFreePath = location.pathname.replace(/^\/(?:zh|en)/, "") || "/";
    for (const alternateLanguage of ["zh", "en"] as const) {
      const selector = `link[data-rvl-alternate="${alternateLanguage}"]`;
      let link = document.head.querySelector<HTMLLinkElement>(selector);
      if (!link) {
        link = document.createElement("link");
        link.rel = "alternate";
        link.hreflang = alternateLanguage === "zh" ? "zh-Hant" : "en";
        link.dataset.rvlAlternate = alternateLanguage;
        document.head.append(link);
      }
      link.href = `${window.location.origin}${import.meta.env.BASE_URL}${alternateLanguage}${languageFreePath}`;
    }
    return () => {
      cancelled = true;
    };
  }, [i18n, language, location.pathname]);

  if (!language) {
    if (isContentRoute(location.pathname)) {
      return (
        <Navigate
          replace
          to={`/${getPreferredLanguage()}${location.pathname}${location.search}${location.hash}`}
        />
      );
    }
    return <NotFound />;
  }

  if (activeLanguage !== language) return null;
  return <Outlet />;
}
