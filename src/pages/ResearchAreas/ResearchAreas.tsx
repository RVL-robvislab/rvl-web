import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { asset } from "../../utils/asset";
import styles from "./ResearchAreas.module.css";

/*
 * /research — every research area as a large card (like the home page, but
 * roomier): number, summary, topics and the area's projects. The whole card
 * opens the area's page; the project links inside still work on their own.
 */
export default function ResearchAreas() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();

  return (
    <>
      <PageHeading pageId="research" lead={t("researchPage.lead")} />
      <div className={`container ${styles.grid}`}>
        {content.site.researchAreas.map((area) => {
          const projects = content.projects.filter(
            (project) => project.area === area.id,
          );
          return (
            <article key={area.id} className={`accent-${area.accent} ${styles.card}`}>
              {area.works[0]?.image && (
                <img
                  className={styles.cover}
                  src={asset(area.works[0].image)}
                  alt=""
                  loading="lazy"
                />
              )}
              <p className={styles.number} aria-hidden="true">
                {area.number}
              </p>
              <h2>
                <Link
                  className={styles.open}
                  to={localizedPath(`/research/${area.id}`)}
                >
                  {area.title[language]}
                </Link>
              </h2>
              {area.summary && (
                <p className={styles.summary}>{area.summary[language]}</p>
              )}

              {area.topics.length > 0 && (
                <>
                  <h3>{t("researchPage.colTopics")}</h3>
                  <ul className={styles.topics}>
                    {area.topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ul>
                </>
              )}

              {area.works.length > 0 && (
                <>
                  <h3>{t("researchPage.works")}</h3>
                  <ul className={styles.topics}>
                    {area.works.slice(0, 4).map((work) => (
                      <li key={work.title}>{work.title}</li>
                    ))}
                    {area.works.length > 4 && (
                      <li className={styles.moreWorks}>+{area.works.length - 4}</li>
                    )}
                  </ul>
                </>
              )}

              {projects.length > 0 && (
                <>
                  <h3>{t("researchPage.colProjects")}</h3>
                  <ul className={styles.projects}>
                    {projects.map((project) => (
                      <li key={project.id}>
                        <Link
                          className={styles.project}
                          to={localizedPath(`/projects/${project.id}`)}
                        >
                          {project.title[language]} →
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <p className={styles.more}>{t("detail.more")} →</p>
            </article>
          );
        })}
      </div>
    </>
  );
}
