import { useTranslation } from "react-i18next";
import type { Person } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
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
}: {
  person: Person;
  detailed?: boolean;
  /** Show the role (e.g. 碩士生) as small text under the name. */
  showRole?: boolean;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const links = Object.entries(person.links ?? {}) as [
    keyof typeof linkLabels,
    string,
  ][];

  return (
    <article className={`reveal ${styles.person} ${detailed ? styles.detailed : ""}`}>
      {person.photo && (
        <img className={styles.photo} src={asset(person.photo)} alt="" loading="lazy" />
      )}
      <div>
        <h3>{person.name[language]}</h3>
        {showRole && <p className={styles.role}>{t(`people.role.${person.role}`)}</p>}
        {person.title && <p className={styles.title}>{person.title[language]}</p>}
        {detailed && person.bio && <p className={styles.bio}>{person.bio[language]}</p>}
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
