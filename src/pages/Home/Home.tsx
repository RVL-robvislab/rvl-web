import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PersonCard from "../../components/PersonCard/PersonCard";
import ProjectCard from "../../components/ProjectCard/ProjectCard";
import { content } from "../../content/loadContent";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import styles from "./Home.module.css";

const members = content.people.filter((person) => person.role !== "alumni");

/*
 * Plan B home, for prospective students: what the lab is, what it has built,
 * what you would work on, who you would work with — and how to join, from the
 * first screen. Research lives here (no separate research page); full member
 * bios, papers, datasets and contact each live on their own page.
 */
export default function Home() {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const { affiliation, researchAreas } = content.site;

  return (
    <>
      <section className={styles.hero}>
        <div className={`container ${styles.heroInner}`}>
          <h1>{affiliation[language]}</h1>
          <ul className={styles.heroAreas}>
            {researchAreas.map((area) => (
              <li key={area.id} className={`accent-${area.accent}`}>
                <a className={styles.chip} href={`#${area.id}`}>
                  {area.title[language]}
                </a>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <Link className={`button ${styles.primary}`} to={localizedPath("/join")}>
              {t("home.apply")} →
            </Link>
            {content.projects.length > 0 && (
              <a className={styles.secondary} href="#projects">
                {t("home.seeProjects")} ↓
              </a>
            )}
          </div>
        </div>
      </section>

      {content.projects.length > 0 && (
        <section id="projects" className={`container ${styles.section}`}>
          <h2 className={styles.title}>{t("home.projects")}</h2>
          <div className={styles.projects}>
            {content.projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </section>
      )}

      <section id="research" className={`container ${styles.section}`}>
        <h2 className={styles.title}>{t("home.youWillWorkOn")}</h2>
        <div className={styles.areas}>
          {researchAreas.map((area) => (
            <article
              key={area.id}
              id={area.id}
              className={`reveal accent-${area.accent} ${styles.area}`}
            >
              <p className={styles.number}>{area.number}</p>
              <h3>{area.title[language]}</h3>
              {area.summary && (
                <p className={styles.summary}>{area.summary[language]}</p>
              )}
              <ul className={styles.topics}>
                {area.topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {members.length > 0 && (
        <section className={`container ${styles.section}`}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{t("home.team")}</h2>
            <Link className={styles.more} to={localizedPath("/people")}>
              {t("home.meetEveryone")} →
            </Link>
          </div>
          <div className={styles.members}>
            {members.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
