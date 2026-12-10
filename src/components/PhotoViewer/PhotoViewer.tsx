import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Person } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { asset } from "../../utils/asset";
import styles from "./PhotoViewer.module.css";

/*
 * A member's photo, large, with their details — in a modal <dialog> over the
 * page (no route change). Esc, the × button or a click outside closes it.
 */
export default function PhotoViewer({
  person,
  onClose,
}: {
  person: Person;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const otherLanguage = language === "zh" ? "en" : "zh";
  const email = person.links?.email;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={person.name[language]}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className={styles.panel}>
        <button
          type="button"
          className={styles.close}
          aria-label={t("people.close")}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        {person.photo && (
          <img
            className={styles.photo}
            src={asset(person.photo)}
            alt={person.name[language]}
          />
        )}
        <div className={styles.info}>
          <p className={styles.role}>{t(`people.role.${person.role}`)}</p>
          <h2>{person.name[language]}</h2>
          {person.name[otherLanguage] !== person.name[language] && (
            <p className={styles.alt}>{person.name[otherLanguage]}</p>
          )}
          {person.title && <p className={styles.title}>{person.title[language]}</p>}
          {person.bio && <p className={styles.bio}>{person.bio[language]}</p>}
          {email && (
            <a className={styles.email} href={email}>
              {email.replace(/^mailto:/u, "")}
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
