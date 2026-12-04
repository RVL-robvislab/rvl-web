import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import styles from "../../components/OverviewTable/OverviewTable.module.css";
import PageHeading from "../../components/PageHeading/PageHeading";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { formatPeriod, isOngoing } from "../../utils/period";

/*
 * /projects — every research project in one table: name, period, funding
 * agency and the lab's role. Newest first; projects without a start date go
 * last, in research-area order.
 */
export default function Projects() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const areas = content.site.researchAreas;
  // Projects without an area sort after those with one.
  const areaIndex = (id: string | undefined) => {
    const index = areas.findIndex((area) => area.id === id);
    return index === -1 ? areas.length : index;
  };
  const projects = [...content.projects].sort(
    (a, b) =>
      (b.start ?? "").localeCompare(a.start ?? "") ||
      areaIndex(a.area) - areaIndex(b.area),
  );
  const missing = <span className={styles.muted}>—</span>;

  return (
    <>
      <PageHeading pageId="projects" lead={t("projectsPage.lead")} />
      <div className="container">
        {projects.length === 0 ? (
          <p className={styles.empty}>{t("projectsPage.empty")}</p>
        ) : (
          <div className={styles.wrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t("projectsPage.colProject")}</th>
                  <th scope="col">{t("projectsPage.colPeriod")}</th>
                  <th scope="col">{t("projectsPage.colFunder")}</th>
                  <th scope="col">{t("projectsPage.colRole")}</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => {
                  const area = areas.find(({ id }) => id === project.area);
                  const period = formatPeriod(
                    project.start,
                    project.end,
                    t("projectsPage.ongoing"),
                  );
                  return (
                    <tr key={project.id} className={`accent-${area?.accent ?? "blue"}`}>
                      <td>
                        <p className={styles.name}>
                          <Link
                            className={styles.nameLink}
                            to={localizedPath(`/projects/${project.id}`)}
                          >
                            {project.title[language]}
                          </Link>
                        </p>
                        {area && (
                          <p className={styles.areaLine}>
                            <span className={styles.area}>{area.title[language]}</span>
                            {isOngoing(project.end) && (
                              <span className={styles.ongoing}>
                                {t("projects.ongoing")}
                              </span>
                            )}
                          </p>
                        )}
                      </td>
                      <td
                        data-label={t("projectsPage.colPeriod")}
                        className={styles.nowrap}
                      >
                        {period ?? missing}
                      </td>
                      <td data-label={t("projectsPage.colFunder")}>
                        {project.funder?.[language] ?? missing}
                      </td>
                      <td data-label={t("projectsPage.colRole")}>
                        {project.role?.[language] ?? missing}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
