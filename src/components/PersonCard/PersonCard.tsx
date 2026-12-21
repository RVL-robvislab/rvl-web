import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Person } from "../../content/schema";
import { useLanguage } from "../../i18n/useLanguage";
import { useLocalizedPath } from "../../i18n/useLocalizedPath";
import { asset } from "../../utils/asset";
import SantaHat from "../../easterEggs/SantaHat";
import { isChristmasSeason } from "../../easterEggs/season";
import PlayMenu, { type Toy } from "../../easterEggs/PlayMenu";
import { useSpinBounce } from "../../easterEggs/useSpinBounce";
import PhotoViewer from "../PhotoViewer/PhotoViewer";
import styles from "./PersonCard.module.css";

// The games are only opened from the photo's right-click menu: load them then.
const Billiards = lazy(() => import("../../easterEggs/Billiards"));
const Bubbles = lazy(() => import("../../easterEggs/Bubbles"));
const ShellGame = lazy(() => import("../../easterEggs/ShellGame"));
const Tetris = lazy(() => import("../../easterEggs/Tetris"));
const Snake = lazy(() => import("../../easterEggs/Snake"));

/*
 * Inside a game, a long press on a touch screen fires `contextmenu` too (on
 * Android): that is a held finger, not a request for the play menu, so only a
 * mouse (or the keyboard's menu key) opens it there. The photo's own long press
 * still opens it (see onPointerDown below).
 */
let lastPointer = "mouse";
document.addEventListener(
  "pointerdown",
  (event) => {
    lastPointer = event.pointerType;
  },
  true,
);

const linkLabels = { email: "Email", scholar: "Scholar", github: "GitHub" } as const;

/*
 * A member. A photo is shown only when `photo` is set; without one there is
 * no placeholder circle — the card is the same text block either way.
 *
 * Clicking a photo opens it large with the member's details (PhotoViewer).
 * The professor's photo is the exception, a small joke: it dodges to a random
 * spot on screen every time someone tries to click it. Right-clicking it opens
 * a menu of toys (spin, bounce, and three games with the lab: billiards, a
 * bubble shooter and "where's the professor?" cups);
 * see src/easterEggs/.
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
  const [viewing, setViewing] = useState(false);
  const [dodge, setDodge] = useState({ x: 0, y: 0 });
  const [misses, setMisses] = useState(0);
  const [taunting, setTaunting] = useState(false);
  const taunts = t("people.taunts", { returnObjects: true }) as string[];
  // The bubble fades a moment after the last miss.
  useEffect(() => {
    if (!taunting) return;
    const timer = window.setTimeout(() => setTaunting(false), 2600);
    return () => window.clearTimeout(timer);
  }, [taunting, misses]);
  // Bubble on the side with more room, so it stays on screen.
  const [bubbleLeft, setBubbleLeft] = useState(false);
  const dodges = person.role === "pi";
  // The photo (and the professor's Santa hat): what spins and bounces.
  const photo = useRef<HTMLSpanElement>(null);
  const [santa] = useState(() => dodges && isChristmasSeason());
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  // iOS Safari never fires contextmenu, so a touch long-press opens the menu too.
  const press = useRef<{ timer: number; x: number; y: number; opened: boolean } | null>(
    null,
  );
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };
  const [toys, setToys] = useState<Record<Toy, boolean>>({
    spin: false,
    bounce: false,
    billiards: false,
    bubbles: false,
    shell: false,
    tetris: false,
    snake: false,
  });
  const [leaving, setLeaving] = useState(false);
  const [bubblesLeaving, setBubblesLeaving] = useState(false);
  const [shellLeaving, setShellLeaving] = useState(false);
  const [tetrisLeaving, setTetrisLeaving] = useState(false);
  const [snakeLeaving, setSnakeLeaving] = useState(false);
  const speed = useSpinBounce(photo, toys.spin, toys.bounce);
  const closeMenu = useCallback(() => setMenu(null), []);
  const gameMenu = (x: number, y: number) => {
    if (lastPointer !== "touch") setMenu({ x, y });
  };
  const endBilliards = useCallback(() => setLeaving(true), []);
  const billiardsGone = useCallback(() => {
    setLeaving(false);
    setToys((on) => ({ ...on, billiards: false }));
  }, []);
  const endBubbles = useCallback(() => setBubblesLeaving(true), []);
  const bubblesGone = useCallback(() => {
    setBubblesLeaving(false);
    setToys((on) => ({ ...on, bubbles: false }));
  }, []);
  const endShell = useCallback(() => setShellLeaving(true), []);
  const shellGone = useCallback(() => {
    setShellLeaving(false);
    setToys((on) => ({ ...on, shell: false }));
  }, []);
  const endTetris = useCallback(() => setTetrisLeaving(true), []);
  const tetrisGone = useCallback(() => {
    setTetrisLeaving(false);
    setToys((on) => ({ ...on, tetris: false }));
  }, []);
  const endSnake = useCallback(() => setSnakeLeaving(true), []);
  const snakeGone = useCallback(() => {
    setSnakeLeaving(false);
    setToys((on) => ({ ...on, snake: false }));
  }, []);
  const pickToy = (toy: Toy) => {
    // Picking a toy that is on resets it. One game at a time.
    if (toy === "billiards" && toys.billiards) endBilliards();
    else if (toy === "bubbles" && toys.bubbles) endBubbles();
    else if (toy === "shell" && toys.shell) endShell();
    else if (toy === "tetris" && toys.tetris) endTetris();
    else if (toy === "snake" && toys.snake) endSnake();
    else if (toy !== "spin" && toy !== "bounce")
      setToys((on) => ({
        ...on,
        billiards: toy === "billiards",
        bubbles: toy === "bubbles",
        shell: toy === "shell",
        tetris: toy === "tetris",
        snake: toy === "snake",
      }));
    else setToys((on) => ({ ...on, [toy]: !on[toy] }));
  };
  const resetAll = () => {
    setToys((on) => ({ ...on, spin: false, bounce: false }));
    if (toys.billiards) endBilliards();
    if (toys.bubbles) endBubbles();
    if (toys.shell) endShell();
    if (toys.tetris) endTetris();
    if (toys.snake) endSnake();
    setDodge({ x: 0, y: 0 });
    setMisses(0);
    setTaunting(false);
  };
  const links = Object.entries(person.links ?? {}) as [
    keyof typeof linkLabels,
    string,
  ][];

  return (
    <article
      className={`reveal ${styles.person} ${detailed ? styles.detailed : ""} ${linked ? styles.linked : ""} ${featured ? styles.featured : ""} ${dodges ? styles.hasDodger : ""}`}
    >
      {person.photo && (
        <button
          type="button"
          className={`${styles.photoButton} ${dodges ? styles.dodging : ""}`}
          style={
            dodges ? { transform: `translate(${dodge.x}px, ${dodge.y}px)` } : undefined
          }
          aria-label={t("people.viewPhoto", { name: person.name[language] })}
          onContextMenu={
            dodges
              ? (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  // From the keyboard (menu key) there is no pointer: use the photo.
                  const box = event.currentTarget.getBoundingClientRect();
                  const fromKeys = event.clientX === 0 && event.clientY === 0;
                  setMenu({
                    x: fromKeys ? box.right : event.clientX,
                    y: fromKeys ? box.top : event.clientY,
                  });
                }
              : undefined
          }
          onPointerDown={
            dodges
              ? (event) => {
                  if (event.pointerType === "mouse") return;
                  const { clientX: x, clientY: y } = event;
                  cancelPress();
                  press.current = {
                    x,
                    y,
                    opened: false,
                    timer: window.setTimeout(() => {
                      if (press.current) press.current.opened = true;
                      setMenu({ x, y });
                    }, 500),
                  };
                }
              : undefined
          }
          onPointerMove={(event) => {
            // A finger that moves is scrolling, not pressing.
            const start = press.current;
            if (
              start &&
              Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
            )
              cancelPress();
          }}
          onPointerUp={cancelPress}
          onPointerCancel={cancelPress}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            // The release that ends a long-press is not a tap.
            if (press.current?.opened) {
              press.current = null;
              return;
            }
            if (dodges) {
              const rect = event.currentTarget.getBoundingClientRect();
              const next = nextDodge(event.currentTarget, dodge);
              setDodge(next);
              // Where the photo lands, in the window: talk from the roomier side.
              const landedLeft = rect.left - dodge.x + next.x;
              setBubbleLeft(landedLeft + rect.width / 2 > window.innerWidth / 2);
              const missed = misses + 1;
              setMisses(missed);
              // From the third miss on, the photo starts talking back.
              if (missed >= 3) setTaunting(true);
            } else setViewing(true);
          }}
        >
          <span ref={photo} className={styles.photoFrame}>
            <img
              className={styles.photo}
              src={asset(person.photo)}
              alt=""
              loading="lazy"
              // Current members are the balls in the professor's billiards game.
              data-ball={
                person.role === "alumni" ? undefined : dodges ? "cue" : "member"
              }
              data-ball-id={person.id}
              data-name={person.name[language]}
            />
            {santa && <SantaHat />}
          </span>
          {dodges && toys.spin && (
            <span className={styles.speed} aria-live="polite">
              {t("play.speed", { speed })}
            </span>
          )}
          {dodges && misses >= 3 && (
            <span
              className={`${styles.taunt} ${taunting ? styles.tauntShown : ""} ${bubbleLeft ? styles.tauntLeft : ""}`}
              role="status"
            >
              {taunts[(misses - 3) % taunts.length]}
            </span>
          )}
        </button>
      )}
      {viewing && <PhotoViewer person={person} onClose={() => setViewing(false)} />}
      {menu && (
        <PlayMenu
          x={menu.x}
          y={menu.y}
          active={{
            ...toys,
            billiards: toys.billiards && !leaving,
            bubbles: toys.bubbles && !bubblesLeaving,
            shell: toys.shell && !shellLeaving,
            tetris: toys.tetris && !tetrisLeaving,
            snake: toys.snake && !snakeLeaving,
          }}
          onPick={pickToy}
          onResetAll={resetAll}
          onClose={closeMenu}
        />
      )}
      <Suspense fallback={null}>
        {toys.billiards && (
          <Billiards
            leaving={leaving}
            onLeft={billiardsGone}
            onMenu={gameMenu}
            onExit={endBilliards}
          />
        )}
        {toys.bubbles && (
          <Bubbles
            leaving={bubblesLeaving}
            onLeft={bubblesGone}
            onMenu={gameMenu}
            onExit={endBubbles}
          />
        )}
        {toys.shell && person.photo && (
          <ShellGame
            photo={asset(person.photo)}
            leaving={shellLeaving}
            onLeft={shellGone}
            onMenu={gameMenu}
            onExit={endShell}
          />
        )}
        {toys.tetris && (
          <Tetris
            leaving={tetrisLeaving}
            onLeft={tetrisGone}
            onMenu={gameMenu}
            onExit={endTetris}
          />
        )}
        {toys.snake && (
          <Snake
            leaving={snakeLeaving}
            onLeft={snakeGone}
            onMenu={gameMenu}
            onExit={endSnake}
          />
        )}
      </Suspense>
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

/*
 * Where the professor's photo jumps next: a random spot inside the visible
 * window, well away from where it is now. Returned as an offset from the
 * photo's place in the card, which is what the CSS transform uses.
 */
function nextDodge(
  button: HTMLElement,
  current: { x: number; y: number },
): { x: number; y: number } {
  const rect = button.getBoundingClientRect();
  const margin = 16;
  // Stay below the sticky header.
  const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const minTop = Math.max(margin, header + margin);
  const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
  const maxTop = Math.max(minTop, window.innerHeight - rect.height - margin);
  // The photo's resting position (without the current offset), in the viewport.
  const homeLeft = rect.left - current.x;
  const homeTop = rect.top - current.y;
  let left = rect.left;
  let top = rect.top;
  for (let tries = 0; tries < 12; tries += 1) {
    left = margin + Math.random() * (maxLeft - margin);
    top = minTop + Math.random() * (maxTop - minTop);
    if (Math.hypot(left - rect.left, top - rect.top) > rect.width * 1.5) break;
  }
  return { x: left - homeLeft, y: top - homeTop };
}
