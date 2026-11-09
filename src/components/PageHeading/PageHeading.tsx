import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./PageHeading.module.css";

/** Large page title (nav label unless `title` is given) with an optional lead line. */
export default function PageHeading({
  pageId,
  title,
  lead,
}: {
  pageId: string;
  title?: string;
  lead?: string;
}) {
  const language = useLanguage();
  const label = content.site.nav.find((item) => item.id === pageId)?.label[language];

  return (
    <header className={`container ${styles.heading}`}>
      <h1>{title ?? label}</h1>
      {lead && <p className={styles.lead}>{lead}</p>}
    </header>
  );
}
