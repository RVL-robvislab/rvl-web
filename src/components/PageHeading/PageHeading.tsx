import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./PageHeading.module.css";

/*
 * Page title on the navy band (nav label unless `title` is given), with a
 * breadcrumb trail (Home › this page), a small eyebrow and an optional lead
 * line. `back` puts a return link inside the band, above the title.
 */
export default function PageHeading({
  pageId,
  title,
  lead,
  back,
}: {
  pageId: string;
  title?: string;
  lead?: string;
  back?: ReactNode;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const home = content.site.nav[0];
  const navItem = content.site.nav.find((item) => item.id === pageId);
  const label = navItem?.label[language];
  // On Chinese pages the eyebrow is the English section name; on English pages, the lab's name.
  const eyebrow = language === "zh" ? navItem?.label.en : content.site.name;

  return (
    <div className={styles.band}>
      {back ? (
        <div className={`container ${styles.back}`}>{back}</div>
      ) : (
        <nav
          className={`container ${styles.crumbs}`}
          aria-label={t("header.breadcrumb")}
        >
          <Link to={localizedPath(home.route)}>{home.label[language]}</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">{title ?? label}</span>
        </nav>
      )}
      <header className={`container ${styles.heading}`}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title ?? label}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </header>
    </div>
  );
}
