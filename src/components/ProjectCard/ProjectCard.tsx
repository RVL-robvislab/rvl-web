import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { Project } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { asset } from "../../utils/asset";
import styles from "./ProjectCard.module.css";

/*
 * One project. The text half is always complete; media, when present, is
 * added above it in the same card — the layout does not change shape.
 * Video never autoplays: it shows its poster until the visitor presses play.
 */
export default function ProjectCard({ project }: { project: Project }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const area = content.site.researchAreas.find((item) => item.id === project.area);
  const { media } = project;

  return (
    <article className={`reveal accent-${area?.accent ?? "blue"} ${styles.card}`}>
      {media?.video ? (
        <video
          className={styles.media}
          controls
          muted
          playsInline
          preload="none"
          poster={media.poster && asset(media.poster)}
          aria-label={media.alt[language]}
        >
          <source src={asset(media.video)} />
        </video>
      ) : media?.image ? (
        <img
          className={styles.media}
          src={asset(media.image)}
          alt={media.alt[language]}
          loading="lazy"
        />
      ) : null}
      <div className={styles.body}>
        {area && <p className={styles.area}>{area.title[language]}</p>}
        <h3>{project.title[language]}</h3>
        <p className={styles.summary}>{project.summary[language]}</p>
        {project.link && (
          <a
            className={styles.link}
            href={project.link}
            target="_blank"
            rel="noreferrer"
          >
            {t("projects.open")} ↗
          </a>
        )}
      </div>
    </article>
  );
}
