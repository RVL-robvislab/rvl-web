import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { content } from "../../content/loadContent";
import type { Person } from "../../content/schema";
import ArrowIcon from "../../components/ArrowIcon/ArrowIcon";
import PageHeading from "../../components/PageHeading/PageHeading";
import { useLanguage } from "../../i18n/useLanguage";
import { getInitials } from "../../utils/text";
import styles from "./People.module.css";

const roleOrder: Person["role"][] = [
  "pi",
  "postdoc",
  "phd",
  "master",
  "undergrad",
  "alumni",
];

function PersonLinks({ person }: { person: Person }) {
  if (!person.links) return null;

  return (
    <div className={styles.links}>
      {Object.entries(person.links).map(([label, url]) => (
        <a key={label} href={url} target="_blank" rel="noreferrer">
          {label} <ArrowIcon external />
        </a>
      ))}
    </div>
  );
}

export default function People() {
  const { t } = useTranslation();
  const language = useLanguage();
  const peopleByRole = useMemo(() => {
    const grouped = new Map<Person["role"], Person[]>();
    for (const person of content.people) {
      const bucket = grouped.get(person.role);
      if (bucket) {
        bucket.push(person);
      } else {
        grouped.set(person.role, [person]);
      }
    }
    return grouped;
  }, []);

  return (
    <>
      <PageHeading pageId="people" />
      <div className={`section container ${styles.groups}`}>
        {roleOrder.map((role) => {
          const people = peopleByRole.get(role) ?? [];
          if (people.length === 0) return null;

          return (
            <section key={role} className={styles.group}>
              <div className={styles.groupTitle}>
                <p className="label">{t(`people.roles.${role}`)}</p>
              </div>
              <div className={styles.peopleGrid}>
                {people.map((person) => (
                  <div key={person.id}>
                    <article
                      className={`${styles.person} ${
                        person.role === "pi" ? styles.pi : ""
                      }`}
                    >
                      <div className={styles.portrait} aria-hidden="true">
                        <span>{getInitials(person.name.en)}</span>
                      </div>
                      <div className={styles.personInfo}>
                        <h2>{person.name[language]}</h2>
                        {person.title && (
                          <p className={styles.title}>{person.title[language]}</p>
                        )}
                        {person.bio && (
                          <p className={styles.bio}>{person.bio[language]}</p>
                        )}
                        <PersonLinks person={person} />
                      </div>
                    </article>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
