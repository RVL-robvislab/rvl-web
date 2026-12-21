import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLocalizedPath } from "../i18n/useLocalizedPath";
import { useModalFocus } from "./useModalFocus";
import styles from "./ShellGame.module.css";

/*
 * "Where's the professor?" — the cups game. Three cups on a table; the
 * professor is shown under one, the cups come down and are swapped around,
 * and the player picks the cup they think he is under. A right guess moves on
 * to the next level, where the cups are swapped more times and faster; a wrong
 * one ends the game. The best level reached is kept in this browser.
 *
 * Swaps are Web Animations on the cups (arcing past each other), awaited one
 * after another; no frame loop.
 */

type Phase = "intro" | "show" | "shuffle" | "guess" | "right" | "wrong" | "leave";

const CUPS = 3;
const BEST_KEY = "rvl-shell-best";

/** Milliseconds per swap at a level: 650 at level 1, faster each level, never under 110. */
function swapMs(level: number) {
  return Math.max(110, Math.round(650 * 0.84 ** (level - 1)));
}

/** How many swaps at a level. */
function swapCount(level: number) {
  return Math.min(5 + level * 2, 30);
}

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export default function ShellGame({
  photo,
  leaving,
  onLeft,
  onMenu,
  onExit,
}: {
  /** The professor's photo. */
  photo: string;
  leaving: boolean;
  onLeft: () => void;
  onMenu: (x: number, y: number) => void;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localize = useLocalizedPath();
  const [phase, setPhase] = useState<Phase>("intro");
  const [level, setLevel] = useState(1);
  const [best, setBest] = useState(readBest);
  /** slots[cup] = where that cup stands (0 left … 2 right). */
  const [slots, setSlots] = useState([0, 1, 2]);
  /** Which cup the professor is under. */
  const [hidden, setHidden] = useState(1);
  /** Cups lifted to show what's under them. */
  const [lifted, setLifted] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const cups = useRef<(HTMLDivElement | null)[]>([]);
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(dialog);
  const run = useRef(0);
  const [width, setWidth] = useState(() => Math.min(720, window.innerWidth - 32));

  const cupW = Math.min(150, width / 4.2);
  const slotX = (slot: number) => width / 2 + (slot - 1) * cupW * 1.35;

  // Lock the page scroll; follow the window size.
  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onResize = () => setWidth(Math.min(720, window.innerWidth - 32));
    window.addEventListener("resize", onResize);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener("resize", onResize);
      run.current += 1; // stop any shuffle in progress
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    run.current += 1;
    setPhase("leave");
    const timer = window.setTimeout(onLeft, 300);
    return () => window.clearTimeout(timer);
  }, [leaving, onLeft]);

  /** Swap the cups standing at two slots, arcing past each other. */
  const swap = async (a: number, b: number, ms: number, current: number[]) => {
    const cupA = current.indexOf(a);
    const cupB = current.indexOf(b);
    const xa = slotX(a) - cupW / 2;
    const xb = slotX(b) - cupW / 2;
    const mid = (xa + xb) / 2;
    const reach = Math.abs(b - a);
    const animations = [
      cups.current[cupA]?.animate(
        [
          { transform: `translate(${xa}px, 0) scale(1)`, zIndex: 2 },
          { transform: `translate(${mid}px, ${18 * reach}px) scale(1.08)`, zIndex: 2 },
          { transform: `translate(${xb}px, 0) scale(1)`, zIndex: 2 },
        ],
        { duration: ms, easing: "ease-in-out" },
      ),
      cups.current[cupB]?.animate(
        [
          { transform: `translate(${xb}px, 0) scale(1)`, zIndex: 1 },
          { transform: `translate(${mid}px, ${-26 * reach}px) scale(0.92)`, zIndex: 1 },
          { transform: `translate(${xa}px, 0) scale(1)`, zIndex: 1 },
        ],
        { duration: ms, easing: "ease-in-out" },
      ),
    ];
    // Commit the new places before the animations end, so nothing jumps back.
    const next = [...current];
    next[cupA] = b;
    next[cupB] = a;
    await Promise.all(
      animations.map((animation) => animation?.finished.catch(() => undefined)),
    );
    return next;
  };

  const playLevel = async (atLevel: number) => {
    const me = ++run.current;
    const alive = () => run.current === me;
    const under = Math.floor(Math.random() * CUPS);
    setHidden(under);
    setPicked(null);
    setNewRecord(false);
    setLevel(atLevel);
    // Show where he is, then cover him.
    setPhase("show");
    setLifted([under]);
    await wait(1300);
    if (!alive()) return;
    setLifted([]);
    await wait(650);
    if (!alive()) return;
    setPhase("shuffle");
    const ms = swapMs(atLevel);
    let current = [...slots];
    for (let i = 0; i < swapCount(atLevel); i += 1) {
      const a = Math.floor(Math.random() * CUPS);
      const b = (a + 1 + Math.floor(Math.random() * (CUPS - 1))) % CUPS;
      const next = await swap(a, b, ms, current);
      if (!alive()) return;
      current = next;
      setSlots(next);
    }
    setPhase("guess");
  };

  const guess = async (cup: number) => {
    if (phase !== "guess") return;
    const me = ++run.current;
    setPicked(cup);
    setLifted([cup]);
    if (cup === hidden) {
      setPhase("right");
      await wait(1500);
      if (run.current !== me) return;
      playLevel(level + 1);
      return;
    }
    setPhase("wrong");
    await wait(600);
    if (run.current !== me) return;
    setLifted([cup, hidden]);
    const reached = level - 1;
    if (reached > best) {
      setBest(reached);
      setNewRecord(true);
      try {
        localStorage.setItem(BEST_KEY, String(reached));
      } catch {
        // Not remembered.
      }
    }
  };

  // Keys 1–3 pick a cup (left to right); Esc ends.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
      const slot = Number(event.key) - 1;
      if (phase === "guess" && slot >= 0 && slot < CUPS) guess(slots.indexOf(slot));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const quitHome = () => {
    onExit();
    navigate(localize("/"));
    window.scrollTo(0, 0);
  };

  const cleared = phase === "wrong" ? level - 1 : level - (phase === "right" ? 0 : 1);
  const message = {
    intro: t("shell.intro"),
    show: t("shell.watch"),
    shuffle: t("shell.shuffling"),
    guess: t("shell.pick"),
    right: t("shell.right"),
    wrong: t("shell.wrong"),
    leave: "",
  }[phase];

  return createPortal(
    <div
      ref={dialog}
      className={`${styles.overlay} ${phase === "leave" ? styles.fading : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("play.shell")}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      <div className={styles.panel} style={{ width }}>
        <header className={styles.top}>
          <p className={styles.heading}>🥤 {t("play.shell")}</p>
          <p className={styles.stat}>
            <span>{t("shell.level")}</span>
            <strong>{level}</strong>
          </p>
          <p className={styles.stat}>
            <span>{t("shell.best")}</span>
            <strong>{best}</strong>
          </p>
          <button type="button" className={styles.quit} onClick={quitHome}>
            ⏹ {t("play.quitHome")}
          </button>
          <button
            type="button"
            className={styles.close}
            aria-label={t("shell.exit")}
            onClick={onExit}
          >
            ×
          </button>
        </header>

        <p
          className={`${styles.message} ${phase === "right" ? styles.good : ""} ${phase === "wrong" ? styles.bad : ""}`}
          role="status"
        >
          {message}
        </p>

        {/* Room above the cups for one to be lifted without covering the message. */}
        <div
          className={styles.table}
          style={{ height: cupW * 1.9, marginTop: cupW * 0.7 }}
        >
          <div className={styles.top3d} />
          {Array.from({ length: CUPS }, (_, cup) => {
            const up = lifted.includes(cup);
            const canPick = phase === "guess";
            return (
              <div
                key={cup}
                ref={(node) => {
                  cups.current[cup] = node;
                }}
                className={styles.spot}
                style={{
                  width: cupW,
                  transform: `translate(${slotX(slots[cup]) - cupW / 2}px, 0)`,
                }}
              >
                <span className={styles.shadow} />
                {cup === hidden && (
                  <img
                    className={`${styles.professor} ${up ? styles.shown : ""}`}
                    src={photo}
                    alt=""
                    draggable={false}
                  />
                )}
                <button
                  type="button"
                  className={`${styles.cup} ${up ? styles.lifted : ""} ${picked === cup ? styles.picked : ""}`}
                  disabled={!canPick}
                  aria-label={t("shell.cupLabel", { n: slots[cup] + 1 })}
                  onClick={() => guess(cup)}
                >
                  <Cup />
                </button>
              </div>
            );
          })}
        </div>

        <div className={styles.footer}>
          {phase === "intro" && (
            <>
              <p className={styles.help}>{t("shell.help")}</p>
              <button
                type="button"
                className={styles.start}
                onClick={() => playLevel(1)}
              >
                {t("shell.start")}
              </button>
            </>
          )}
          {(phase === "shuffle" || phase === "show") && (
            <p className={styles.help}>
              {t("shell.speed", { count: swapCount(level), ms: swapMs(level) })}
            </p>
          )}
          {phase === "guess" && <p className={styles.help}>{t("shell.keys")}</p>}
          {phase === "wrong" && (
            <div className={styles.result}>
              <p>{t("shell.result", { count: cleared })}</p>
              {newRecord && <p className={styles.record}>{t("shell.record")}</p>}
              <div className={styles.actions}>
                <button type="button" onClick={quitHome}>
                  {t("play.home")}
                </button>
                <button
                  type="button"
                  className={styles.start}
                  onClick={() => playLevel(1)}
                >
                  {t("play.again")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A red magic cup, upside down: narrow top, wide rim at the bottom. */
function Cup() {
  return (
    <svg viewBox="0 0 120 130" aria-hidden="true" focusable="false">
      {/* Body, lighter on the left. */}
      <path d="M26 14 Q26 6 34 6 H86 Q94 6 94 14 L106 112 H14 Z" fill="#d62839" />
      <path d="M26 14 Q26 6 34 6 H60 V112 H14 Z" fill="#e8475a" />
      {/* A gold band. */}
      <path d="M21 58 H99 L101 72 H19 Z" fill="#f3c74b" />
      <path d="M21 58 H60 V72 H19 Z" fill="#ffd86b" />
      {/* Rim at the bottom. */}
      <rect x="8" y="106" width="104" height="16" rx="8" fill="#a3172a" />
      <rect x="8" y="106" width="52" height="16" rx="8" fill="#b81f33" />
      {/* Shine. */}
      <path
        d="M36 16 L28 96"
        stroke="#ffffff"
        strokeOpacity="0.35"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
