import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router-dom";
import logoUrl from "../../../assets/logo.png";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLanguageSwitchPaths, useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./Header.module.css";

export default function Header() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const { zh: zhPath, en: enPath } = useLanguageSwitchPaths();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className={styles.header}>
      <a className="skip-link" href="#main-content">
        {t("common.skip")}
      </a>
      <div className={styles.inner}>
        <Link
          className={styles.brand}
          to={localizedPath("/")}
          aria-label={content.site.name}
        >
          <img src={logoUrl} alt="" />
        </Link>
        <button
          className={styles.menuButton}
          type="button"
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t("common.close") : t("common.menu")}
        </button>
        <div
          id="site-navigation"
          className={`${styles.navigation} ${open ? styles.navigationOpen : ""}`}
        >
          <nav aria-label="Main navigation">
            {content.site.nav.map((item) => (
              <NavLink
                key={item.id}
                to={localizedPath(item.route)}
                end={item.route === "/"}
                className={({ isActive }) => (isActive ? styles.active : undefined)}
              >
                {item.label[language]}
              </NavLink>
            ))}
          </nav>
          <div className={styles.languages} aria-label="Language">
            <Link
              to={zhPath}
              className={language === "zh" ? styles.languageActive : undefined}
              aria-current={language === "zh" ? "page" : undefined}
              lang="zh-Hant"
            >
              中
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              to={enPath}
              className={language === "en" ? styles.languageActive : undefined}
              aria-current={language === "en" ? "page" : undefined}
              lang="en"
            >
              EN
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
