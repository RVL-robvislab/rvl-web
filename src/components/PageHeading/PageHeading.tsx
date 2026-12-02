import type { ReactNode } from "react";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./PageHeading.module.css";

/*
 * Large page title on a soft blue band (nav label unless `title` is given),
 * with a small eyebrow above it and an optional lead line. `back` puts a
 * return link inside the band, above the title.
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
  const language = useLanguage();
  const navItem = content.site.nav.find((item) => item.id === pageId);
  const label = navItem?.label[language];
  // On Chinese pages the eyebrow is the English section name; on English pages, the lab's name.
  const eyebrow = language === "zh" ? navItem?.label.en : content.site.name;

  return (
    <div className={styles.band}>
      {back && <div className={`container ${styles.back}`}>{back}</div>}
      <header className={`container ${styles.heading}`}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title ?? label}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </header>
    </div>
  );
}
