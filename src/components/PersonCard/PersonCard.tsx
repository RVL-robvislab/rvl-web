import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Person } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { asset } from "../../utils/asset";
import styles from "./PersonCard.module.css";

const linkLabels = { email: "Email", scholar: "Scholar", github: "GitHub" } as const;

/*
 * A member. A photo is shown only when `photo` is set; without one there is
 * no placeholder circle — the card is the same text block either way.
 */
export default function PersonCard({
  person,
  detailed = false,
  showRole = false,
  linked = false,
  featured = false,
}: {
  person: Person;
  detailed?: boolean;
  /** Show the role (e.g. 碩士生) as small text under the name. */
  showRole?: boolean;
  /** Make the whole card open the person's own page (/people/<id>). */
  linked?: boolean;
  /** Large navy card (the professor on the home page): role above the name, interests as tags. */
  featured?: boolean;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const localizedPath = useLocalizedPath();
  const links = Object.entries(person.links ?? {}) as [
    keyof typeof linkLabels,
    string,
  ][];

  return (
    <article
      className={`reveal ${styles.person} ${detailed ? styles.detailed : ""} ${linked ? styles.linked : ""} ${featured ? styles.featured : ""}`}
    >
      {person.photo && (
        <img className={styles.photo} src={asset(person.photo)} alt="" loading="lazy" />
      )}
      <div>
        {featured && (
          <p className={styles.eyebrow}>{t(`people.role.${person.role}`)}</p>
        )}
        <h3>
          {linked ? (
            <Link className={styles.open} to={localizedPath(`/people/${person.id}`)}>
              {person.name[language]}
            </Link>
          ) : (
            person.name[language]
          )}
        </h3>
        {showRole && <p className={styles.role}>{t(`people.role.${person.role}`)}</p>}
        {person.title && <p className={styles.title}>{person.title[language]}</p>}
        {detailed && person.bio && <p className={styles.bio}>{person.bio[language]}</p>}
        {featured && person.interests.length > 0 && (
          <ul className={styles.interests}>
            {person.interests.map((interest) => (
              <li key={interest.en}>{interest[language]}</li>
            ))}
          </ul>
        )}
        {linked && <p className={styles.profile}>{t("profile.view")} →</p>}
        {detailed && links.length > 0 && (
          <p className={styles.links}>
            {links.map(([key, url]) => (
              <a
                key={key}
                href={url}
                {...(key === "email" ? {} : { target: "_blank", rel: "noreferrer" })}
              >
                {linkLabels[key]}
              </a>
            ))}
          </p>
        )}
      </div>
    </article>
  );
}
