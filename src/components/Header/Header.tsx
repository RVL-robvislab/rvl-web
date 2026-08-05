import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router-dom";
import logoUrl from "../../../assets/logo.png";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLanguageSwitchPaths, useLocalizedPath } from "../../i18n/useLocalizedPath";
import { usePageOrder } from "../../hooks/usePageOrder";
import { supportsViewTransitions } from "../../utils/viewTransitions";
import styles from "./Header.module.css";

export default function Header() {
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const { zh: zhPath, en: enPath } = useLanguageSwitchPaths();
  const { current } = usePageOrder();
  const viewTransition = Boolean(current) && supportsViewTransitions();

  useEffect(() => setOpen(false), [pathname, hash]);

  return (
    <header className={styles.header}>
      <a className="skip-link" href="#main-content">
        {t("common.skip")}
      </a>
      <div className={styles.inner}>
        <NavLink
          className={styles.brand}
          to={localizedPath("/")}
          viewTransition={viewTransition}
          aria-label={content.site.name}
        >
          <img src={logoUrl} alt="" />
        </NavLink>
        <div className={styles.controls}>
          <Link className={styles.indexLink} to={localizedPath("/index")}>
            INDEX
          </Link>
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
        </div>
        <div
          id="site-navigation"
          className={`${styles.navigation} ${open ? styles.navigationOpen : ""}`}
        >
          <nav aria-label="Main navigation">
            {content.site.nav.map((item, index) => (
              <NavLink
                key={item.id}
                to={localizedPath(item.route)}
                end={item.route === "/"}
                viewTransition={viewTransition}
                className={current?.id === item.id ? styles.active : undefined}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.label[language]}
              </NavLink>
            ))}
          </nav>
          <div className={styles.languages} aria-label="Language">
            <Link
              to={zhPath}
              viewTransition={viewTransition}
              className={language === "zh" ? styles.languageActive : undefined}
              aria-current={language === "zh" ? "page" : undefined}
            >
              中
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              to={enPath}
              viewTransition={viewTransition}
              className={language === "en" ? styles.languageActive : undefined}
              aria-current={language === "en" ? "page" : undefined}
            >
              EN
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
