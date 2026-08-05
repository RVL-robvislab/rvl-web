import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation } from "react-router-dom";
import logoUrl from "../../../assets/logo.png";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./Header.module.css";

const routes = [
  { key: "research", path: "/research" },
  { key: "people", path: "/people" },
  { key: "publications", path: "/publications" },
  { key: "datasets", path: "/datasets" },
  { key: "schedule", path: "/schedule" },
  { key: "join", path: "/join" },
] as const;

export default function Header() {
  const { i18n, t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const language = useLanguage();

  useEffect(() => setOpen(false), [pathname]);

  const switchLanguage = (nextLanguage: "zh" | "en") => {
    void i18n.changeLanguage(nextLanguage);
  };

  return (
    <header className={styles.header}>
      <a className="skip-link" href="#main-content">
        {t("common.skip")}
      </a>
      <div className={styles.inner}>
        <NavLink className={styles.brand} to="/" aria-label={content.site.name}>
          <img src={logoUrl} alt="" />
        </NavLink>
        <button
          className={styles.menuButton}
          type="button"
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen((current) => !current)}
        >
          <span>{open ? t("common.close") : t("common.menu")}</span>
          <span className={`${styles.menuIcon} ${open ? styles.menuIconOpen : ""}`}>
            <i />
            <i />
          </span>
        </button>
        <div
          id="site-navigation"
          className={`${styles.navigation} ${open ? styles.navigationOpen : ""}`}
        >
          <nav aria-label="Main navigation">
            {routes.map(({ key, path }) => (
              <NavLink
                key={key}
                to={path}
                className={({ isActive }) => (isActive ? styles.active : undefined)}
              >
                {content.site.nav[key][language]}
              </NavLink>
            ))}
          </nav>
          <div className={styles.languages} aria-label="Language">
            <button
              type="button"
              className={language === "zh" ? styles.languageActive : undefined}
              onClick={() => switchLanguage("zh")}
              aria-pressed={language === "zh"}
            >
              中
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              className={language === "en" ? styles.languageActive : undefined}
              onClick={() => switchLanguage("en")}
              aria-pressed={language === "en"}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
