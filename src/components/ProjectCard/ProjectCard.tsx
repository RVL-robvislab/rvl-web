import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { Project } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { asset } from "../../utils/asset";
import { formatPeriod, isOngoing } from "../../utils/period";
import styles from "./ProjectCard.module.css";

/*
 * One project. The text half is always complete; media, when present, is
 * added above it in the same card — the layout does not change shape.
 * Video never autoplays: it shows its poster until the visitor presses play.
 * The whole card opens the project's own page (/projects/:id); the video and
 * the external link sit above that click area so they still work on their own.
 */
export default function ProjectCard({ project }: { project: Project }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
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
        <div className={styles.tags}>
          {area && <p className={styles.area}>{area.title[language]}</p>}
          {isOngoing(project.end) && (
            <p className={styles.ongoing}>{t("projects.ongoing")}</p>
          )}
        </div>
        <h3>
          <Link className={styles.open} to={localizedPath(`/projects/${project.id}`)}>
            {project.title[language]}
          </Link>
        </h3>
        {project.summary ? (
          <p className={styles.summary}>{project.summary[language]}</p>
        ) : (
          <dl className={styles.facts}>
            {[
              [
                t("projectsPage.colPeriod"),
                formatPeriod(project.start, project.end, t("projectsPage.ongoing")),
              ],
              [t("projectsPage.colFunder"), project.funder?.[language]],
              [t("projectsPage.colRole"), project.role?.[language]],
            ].map(
              ([label, value]) =>
                value && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
        <p className={styles.more}>{t("detail.more")} →</p>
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
