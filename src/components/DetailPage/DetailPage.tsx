import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { LocalizedText, Project } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import PersonCard from "../PersonCard/PersonCard";
import ProjectCard from "../ProjectCard/ProjectCard";
import styles from "./DetailPage.module.css";

/*
 * Shared layout for a research area's or a project's own page. Only `title` is
 * required; every other section appears only when it has content, so a page
 * with nothing but a summary is still complete.
 */
export default function DetailPage({
  accent,
  backTo,
  eyebrow,
  title,
  lead,
  media,
  body,
  topics = [],
  projects = [],
  members,
  publications,
  footer,
}: {
  accent: string;
  /** Home-page section to return to, e.g. "research" → /#research. */
  backTo: string;
  eyebrow?: string;
  title: string;
  lead?: string;
  media?: ReactNode;
  body: LocalizedText[];
  topics?: string[];
  projects?: Project[];
  members: string[];
  publications: string[];
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const people = members.flatMap(
    (id) => content.people.find((person) => person.id === id) ?? [],
  );
  const papers = publications.flatMap(
    (id) => content.publications.find((paper) => paper.id === id) ?? [],
  );

  return (
    <div className={`accent-${accent}`}>
      <div className={styles.band}>
        <div className={`container ${styles.back}`}>
          <Link to={`${localizedPath("/")}#${backTo}`}>← {t("detail.back")}</Link>
        </div>

        <header className={`container ${styles.heading}`}>
          {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
          <h1>{title}</h1>
          {lead && <p className={styles.lead}>{lead}</p>}
        </header>
      </div>

      <div className={`container ${styles.content}`}>
        {media && <div className={styles.media}>{media}</div>}

        {body.length > 0 && (
          <div className={styles.body}>
            {body.map((paragraph, index) => (
              <p key={index}>{paragraph[language]}</p>
            ))}
          </div>
        )}

        {topics.length > 0 && (
          <section className={styles.section}>
            <h2>{t("detail.topics")}</h2>
            <ul className={styles.topics}>
              {topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </section>
        )}

        {projects.length > 0 && (
          <section className={styles.section}>
            <h2>{t("detail.projects")}</h2>
            <div className={styles.projects}>
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </section>
        )}

        {people.length > 0 && (
          <section className={styles.section}>
            <h2>{t("detail.members")}</h2>
            <div className={styles.members}>
              {people.map((person) => (
                <PersonCard key={person.id} person={person} showRole />
              ))}
            </div>
          </section>
        )}

        {papers.length > 0 && (
          <section className={styles.section}>
            <h2>{t("detail.publications")}</h2>
            <ul className={styles.papers}>
              {papers.map((paper) => (
                <li key={paper.id}>
                  <p className={styles.venue}>
                    {paper.venue} · {paper.year}
                  </p>
                  <p className={styles.paperTitle}>{paper.title}</p>
                  <p className={styles.authors}>{paper.authors.join(", ")}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  );
}
