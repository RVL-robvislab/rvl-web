import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import PersonCard from "../../components/PersonCard/PersonCard";
import { content } from "../../content/loadContent";
import type { Person } from "../../content/schema";
import { alumniByYear } from "../../utils/alumni";
import styles from "./People.module.css";

const roleOrder: Person["role"][] = [
  "pi",
  "postdoc",
  "assistant",
  "phd",
  "master",
  "undergrad",
  "alumni",
];
const groups = roleOrder
  .map(
    (role) => [role, content.people.filter((person) => person.role === role)] as const,
  )
  .filter(([, people]) => people.length > 0);

/* The newest class stays on show; everyone earlier folds into one native <details>. */
function Alumni({ people }: { people: Person[] }) {
  const { t } = useTranslation();
  const [[latestYear, latest], ...earlier] = alumniByYear(people);
  const earlierCount = earlier.reduce((sum, [, alumni]) => sum + alumni.length, 0);

  return (
    <>
      <YearGroup year={latestYear} people={latest} />
      {earlier.length > 0 && (
        <details className={styles.earlier}>
          <summary>
            {t("people.earlierAlumni")}
            <span className={styles.count}>{earlierCount}</span>
          </summary>
          {earlier.map(([year, alumni]) => (
            <YearGroup key={year ?? "other"} year={year} people={alumni} />
          ))}
        </details>
      )}
    </>
  );
}

function YearGroup({ year, people }: { year?: number; people: Person[] }) {
  const { t } = useTranslation();

  return (
    <div className={styles.year}>
      <h3>{year ?? t("people.alumniOther")}</h3>
      <div className={styles.grid}>
        {people.map((person) => (
          <PersonCard key={person.id} person={person} />
        ))}
      </div>
    </div>
  );
}

export default function People() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeading pageId="people" />
      <div className={`container ${styles.groups}`}>
        {groups.length === 0 && <p className={styles.empty}>{t("people.empty")}</p>}
        {groups.map(([role, people]) => (
          <section key={role} className={styles.group} data-role={role}>
            <h2>{t(`people.roles.${role}`)}</h2>
            {role === "alumni" ? (
              <Alumni people={people} />
            ) : (
              <div className={styles.grid}>
                {people.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    detailed
                    linked={person.role === "pi"}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
