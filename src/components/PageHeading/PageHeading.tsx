import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./PageHeading.module.css";

export default function PageHeading({
  pageId,
  subtitle,
  artwork,
}: {
  pageId: string;
  subtitle?: string;
  artwork?: string;
}) {
  const language = useLanguage();
  const page = content.site.nav.find((item) => item.id === pageId);
  if (!page) return null;

  const title =
    pageId === "home" ? content.site.affiliation[language] : page.label[language];

  return (
    <section className={styles.heading}>
      <div
        data-page={pageId}
        className={`container ${styles.inner} ${artwork ? styles.withArtwork : ""}`}
      >
        <div className={styles.copy}>
          <h1>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {artwork && (
          <img
            className={styles.artwork}
            src={artwork}
            alt=""
            decoding="async"
            fetchPriority="high"
          />
        )}
      </div>
    </section>
  );
}
