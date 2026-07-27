import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { SiteConfig } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import ArrowIcon from "../ArrowIcon/ArrowIcon";
import styles from "./ResearchCard.module.css";

type ResearchArea = SiteConfig["researchAreas"][number];

type ResearchCardProps = {
  area: ResearchArea;
  compact?: boolean;
};

export default function ResearchCard({ area, compact = false }: ResearchCardProps) {
  const { t } = useTranslation();
  const language = useLanguage();

  return (
    <article
      className={`${styles.card} ${styles[area.accent]} ${compact ? styles.compact : ""}`}
    >
      <div className={styles.visual} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className={styles.body}>
        <span className={styles.number}>{area.number}</span>
        <h3>{area.title[language]}</h3>
        <p>{area.summary[language]}</p>
        {!compact && (
          <ul>
            {area.topics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
        )}
        <Link to={`/research#${area.id}`}>
          {t("common.learnMore")} <ArrowIcon />
        </Link>
      </div>
    </article>
  );
}
