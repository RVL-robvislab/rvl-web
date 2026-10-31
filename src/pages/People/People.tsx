import { useTranslation } from "react-i18next";
import PageHeading from "../../components/PageHeading/PageHeading";
import PersonCard from "../../components/PersonCard/PersonCard";
import { content } from "../../content/loadContent";
import type { Person } from "../../content/schema";
import styles from "./People.module.css";

const roleOrder: Person["role"][] = [
  "pi",
  "postdoc",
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

export default function People() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeading pageId="people" />
      <div className={`container ${styles.groups}`}>
        {groups.length === 0 && <p className={styles.empty}>{t("people.empty")}</p>}
        {groups.map(([role, people]) => (
          <section key={role} className={styles.group}>
            <h2>{t(`people.roles.${role}`)}</h2>
            <div className={styles.grid}>
              {people.map((person) => (
                <PersonCard key={person.id} person={person} detailed />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
