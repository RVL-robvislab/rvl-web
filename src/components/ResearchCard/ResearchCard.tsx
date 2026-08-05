import { useTranslation } from "react-i18next";
import type { SiteConfig } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import styles from "./ResearchCard.module.css";

type ResearchArea = SiteConfig["researchAreas"][number];

export default function ResearchCard({ area }: { area: ResearchArea }) {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <article className={`${styles.card} ${styles[area.accent]}`}>
      <div className={styles.body}>
        <span className={styles.number}>{area.number}</span>
        <h3>{area.title[language]}</h3>
        <ul>
          {area.topics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
        {area.summary && (
          <details>
            <summary>{t("research.context")}</summary>
            <p>{area.summary[language]}</p>
          </details>
        )}
      </div>
    </article>
  );
}
