import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PersonCard from "../../components/PersonCard/PersonCard";
import ProjectCard from "../../components/ProjectCard/ProjectCard";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { isOngoing } from "../../utils/period";
import styles from "./Home.module.css";

const members = content.people.filter((person) => person.role !== "alumni");
const pis = members.filter((person) => person.role === "pi");
/* Up to six projects on the home page: ongoing first, then newest. */
const homeProjects = [...content.projects]
  .sort(
    (a, b) =>
      Number(isOngoing(b.end)) - Number(isOngoing(a.end)) ||
      (b.start ?? "").localeCompare(a.start ?? ""),
  )
  .slice(0, 6);
const assistants = members.filter((person) => person.role === "assistant");
const students = members.filter(
  (person) => person.role !== "pi" && person.role !== "assistant",
);

/*
 * Plan B home, for prospective students: what the lab is, what it has built,
 * what you would work on, who you would work with — and how to join, from the
 * first screen. Each project and research area opens its own detail page; full
 * member bios, papers, datasets and contact each live on their own page.
 */
export default function Home() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const { affiliation, researchAreas } = content.site;
  const otherLanguage = language === "zh" ? "en" : "zh";

  return (
    <>
      <section className={styles.hero}>
        {/* Decoration: a camera viewfinder — focus corners and a target. */}
        <div className={styles.viewfinder} aria-hidden="true">
          <span className={styles.target} />
        </div>
        <div className={`container ${styles.heroInner}`}>
          <h1>
            {affiliation[language]}
            {affiliation[otherLanguage] !== affiliation[language] && (
              <span
                className={styles.heroAlt}
                lang={otherLanguage === "zh" ? "zh-Hant" : "en"}
              >
                {affiliation[otherLanguage]}
              </span>
            )}
          </h1>
          <div className={styles.actions}>
            <Link className={`button ${styles.primary}`} to={localizedPath("/join")}>
              {t("home.contact")}
            </Link>
            {content.projects.length > 0 && (
              <a className={`button ${styles.secondary}`} href="#projects">
                {t("home.details")}
              </a>
            )}
          </div>
        </div>
      </section>

      {content.projects.length > 0 && (
        <section id="projects" className={`container ${styles.section}`}>
          <p className="eyebrow">{t("home.projectsEyebrow")}</p>
          <h2 className={styles.title}>{t("home.projects")}</h2>
          <div className={styles.projects}>
            {homeProjects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
          <ViewAll
            to={localizedPath("/projects")}
            label={t("home.allProjects", { count: content.projects.length })}
          />
        </section>
      )}

      <section id="research" className={styles.band}>
        <div className="container">
          <p className="eyebrow">{t("home.areasEyebrow")}</p>
          <h2 className={styles.title}>{t("home.youWillWorkOn")}</h2>
          <div className={styles.areas}>
            {researchAreas.map((area) => (
              <article
                key={area.id}
                id={area.id}
                className={`reveal accent-${area.accent} ${styles.area}`}
              >
                <p className={styles.number} aria-hidden="true">
                  {area.number}
                </p>
                <h3>
                  <Link
                    className={styles.open}
                    to={localizedPath(`/research/${area.id}`)}
                  >
                    {area.title[language]}
                  </Link>
                </h3>
                {area.summary && (
                  <p className={styles.summary}>{area.summary[language]}</p>
                )}
                {area.topics.length > 0 && (
                  <ul className={styles.topics}>
                    {area.topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ul>
                )}
                {area.works.length > 0 && (
                  <p className={styles.workCount}>
                    {t("researchPage.worksCount", { count: area.works.length })}
                  </p>
                )}
              </article>
            ))}
          </div>
          <ViewAll
            to={localizedPath("/research")}
            label={t("home.allAreas", { count: researchAreas.length })}
          />
        </div>
      </section>

      {members.length > 0 && (
        <section className={`container ${styles.section}`}>
          <p className="eyebrow">{t("home.teamEyebrow")}</p>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{t("home.team")}</h2>
            <Link className={styles.more} to={localizedPath("/people")}>
              {t("home.meetEveryone")} →
            </Link>
          </div>
          {pis.length > 0 && (
            <div className={`${styles.members} ${styles.pis}`}>
              {pis.map((person) => (
                <PersonCard key={person.id} person={person} linked />
              ))}
            </div>
          )}
          {assistants.length > 0 && (
            <div className={styles.members}>
              {assistants.map((person) => (
                <PersonCard key={person.id} person={person} showRole />
              ))}
            </div>
          )}
          {students.length > 0 && (
            <div className={styles.members}>
              {students.map((person) => (
                <PersonCard key={person.id} person={person} showRole />
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}

/* "Browse all …" link at the bottom right of a section: text plus a round arrow. */
function ViewAll({ to, label }: { to: string; label: string }) {
  return (
    <div className={styles.viewAllRow}>
      <Link className={styles.viewAll} to={to}>
        <span>{label}</span>
        <span className={styles.viewAllArrow} aria-hidden="true">
          →
        </span>
      </Link>
    </div>
  );
}
