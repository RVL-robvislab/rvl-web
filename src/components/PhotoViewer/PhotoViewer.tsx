import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Person } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { asset } from "../../utils/asset";
import styles from "./PhotoViewer.module.css";

/** Stars in the card's corner, by role. */
const rarity: Record<Person["role"], number> = {
  pi: 3,
  postdoc: 2,
  assistant: 2,
  phd: 2,
  master: 1,
  undergrad: 1,
  alumni: 1,
};

/*
 * A member as a trading card, in a modal <dialog> over the page (no route
 * change). The card arrives face down and spins a turn and a half to land
 * face up; clicking it spins it twice more. Esc, the × button or a click
 * outside closes it. The back is the lab's own design (a viewfinder emblem):
 * navy and gold for current members, burgundy and silver for alumni.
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
  const card = useRef<HTMLDivElement>(null);
  const otherLanguage = language === "zh" ? "en" : "zh";
  const email = person.links?.email;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    // Face down (180°) plus one full turn — once the photo is decoded, so
    // the spin doesn't stutter while the image loads.
    const photo = card.current?.querySelector("img");
    const ready = photo?.decode
      ? photo.decode().catch(() => undefined)
      : Promise.resolve();
    let cancelled = false;
    Promise.race([ready, new Promise((done) => window.setTimeout(done, 400))]).then(
      () => {
        if (!cancelled) spin(card.current, -540, 1600);
      },
    );
    return () => {
      cancelled = true;
      element?.close();
    };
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
      <button
        type="button"
        className={styles.close}
        aria-label={t("people.close")}
        onClick={() => dialog.current?.close()}
      >
        ×
      </button>
      <div className={styles.stage}>
        <div
          ref={card}
          className={`${styles.card} ${person.role === "pi" ? styles.gold : ""} ${person.role === "alumni" ? styles.alumni : ""}`}
          onClick={() => spin(card.current, -720, 1500)}
          title={t("people.spinCard")}
        >
          <div className={styles.front}>
            <header className={styles.header}>
              <div>
                <h2>{person.name[language]}</h2>
                {person.name[otherLanguage] !== person.name[language] && (
                  <p className={styles.alt}>{person.name[otherLanguage]}</p>
                )}
              </div>
              <p className={styles.role}>{t(`people.role.${person.role}`)}</p>
            </header>
            <div className={styles.window}>
              {person.photo && (
                <img src={asset(person.photo)} alt={person.name[language]} />
              )}
            </div>
            <div className={styles.text}>
              {person.title && <p className={styles.title}>{person.title[language]}</p>}
              {person.bio && <p className={styles.bio}>{person.bio[language]}</p>}
              {email && (
                <a
                  className={styles.email}
                  href={email}
                  onClick={(event) => event.stopPropagation()}
                >
                  {email.replace(/^mailto:/u, "")}
                </a>
              )}
            </div>
            <footer className={styles.footer}>
              <span>ROBOT VISION LAB · NTUT</span>
              <span aria-label={t("people.rarity", { stars: rarity[person.role] })}>
                {"★".repeat(rarity[person.role])}
              </span>
            </footer>
          </div>
          <div className={styles.back} aria-hidden="true">
            <div className={styles.emblem}>
              <span className={styles.lens} />
            </div>
            <p className={styles.wordmark}>RVL</p>
            <p className={styles.tagline}>
              {person.role === "alumni" ? "RVL ALUMNI" : "ROBOT VISION LAB"}
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Spin the card from `from` degrees round to face up (0°). */
function spin(element: HTMLElement | null, from: number, duration: number) {
  if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.getAnimations().forEach((animation) => animation.cancel());
  // Two keyframes and one smooth curve: no change of speed partway through.
  // Starts fast and slows gently to a stop, face up.
  element.animate(
    [
      { transform: `rotateY(${from}deg) scale(0.6)` },
      { transform: "rotateY(0deg) scale(1)" },
    ],
    { duration, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
  );
}
