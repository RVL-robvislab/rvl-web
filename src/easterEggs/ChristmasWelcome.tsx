import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { isChristmasSeason } from "./season";
import styles from "./ChristmasWelcome.module.css";

/** How long the decorations stay, in ms (then they fade and are removed). */
const SHOW_MS = 10_000;
const FADE_MS = 900;

/** Once per page load: navigating inside the site doesn't bring them back. */
let played = false;

const BULB_COLORS = ["#ff4d5e", "#ffd34d", "#4ade80", "#60a5fa", "#f472b6"];

/*
 * A Christmas welcome when the site is opened in December: a string of lights
 * along the top, snow falling, baubles hanging from the corners, a little snow
 * bank and two trees at the bottom, and a greeting. It lasts about ten seconds,
 * then fades out and removes itself. Nothing on the page is blocked — every
 * part ignores the pointer. Every animation runs a set number of times (none
 * loop forever); with reduced motion only the greeting shows.
 */
export default function ChristmasWelcome() {
  const { t } = useTranslation();
  const [on, setOn] = useState(() => !played && isChristmasSeason());
  const [fading, setFading] = useState(false);
  const [flakes] = useState(() =>
    Array.from({ length: 46 }, (_, index) => ({
      key: index,
      left: Math.random() * 100,
      size: 10 + Math.random() * 16,
      delay: Math.random() * 3.5,
      duration: 5 + Math.random() * 3.5,
      drift: -60 + Math.random() * 120,
      opacity: 0.55 + Math.random() * 0.45,
      glyph: Math.random() < 0.65 ? "❄" : "•",
    })),
  );

  useEffect(() => {
    if (!on) return;
    played = true;
    const fade = window.setTimeout(() => setFading(true), SHOW_MS - FADE_MS);
    const done = window.setTimeout(() => setOn(false), SHOW_MS);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(done);
    };
  }, [on]);

  if (!on) return null;

  const bulbs = 28;

  return createPortal(
    <div
      className={`${styles.layer} ${fading ? styles.fading : ""}`}
      aria-hidden="true"
    >
      {/* A string of lights across the top. */}
      <svg className={styles.lights} viewBox="0 0 1000 60" preserveAspectRatio="none">
        <path
          d="M0 8 Q 18 34 36 8 T 72 8 T 108 8 T 144 8 T 180 8 T 216 8 T 252 8 T 288 8 T 324 8 T 360 8 T 396 8 T 432 8 T 468 8 T 504 8 T 540 8 T 576 8 T 612 8 T 648 8 T 684 8 T 720 8 T 756 8 T 792 8 T 828 8 T 864 8 T 900 8 T 936 8 T 972 8 T 1008 8"
          fill="none"
          stroke="#1f3b2a"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className={styles.bulbs}>
        {Array.from({ length: bulbs }, (_, index) => (
          <span
            key={index}
            className={styles.bulb}
            style={{
              left: `${((index + 0.5) / bulbs) * 100}%`,
              color: BULB_COLORS[index % BULB_COLORS.length],
              animationDelay: `${(index % 4) * 0.25}s`,
            }}
          />
        ))}
      </div>

      {/* Baubles hanging from the top corners. */}
      <span className={`${styles.bauble} ${styles.baubleA}`} />
      <span className={`${styles.bauble} ${styles.baubleB}`} />
      <span className={`${styles.bauble} ${styles.baubleC}`} />
      <span className={`${styles.bauble} ${styles.baubleD}`} />

      {/* Snow. */}
      {flakes.map((flake) => (
        <span
          key={flake.key}
          className={styles.flake}
          style={{
            left: `${flake.left}%`,
            fontSize: `${flake.size}px`,
            opacity: flake.opacity,
            animationDelay: `${flake.delay}s`,
            animationDuration: `${flake.duration}s`,
            ["--drift" as string]: `${flake.drift}px`,
          }}
        >
          {flake.glyph}
        </span>
      ))}

      {/* Snow bank and trees along the bottom. */}
      <div className={styles.ground} />
      <Tree className={`${styles.tree} ${styles.treeLeft}`} />
      <Tree className={`${styles.tree} ${styles.treeRight}`} />

      <p className={styles.greeting}>{t("christmas.greeting")}</p>
    </div>,
    document.body,
  );
}

function Tree({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 100 130">
      <rect x="44" y="104" width="12" height="20" rx="2" fill="#7a4a24" />
      <path d="M50 30 L88 84 H12 Z" fill="#1f7a3f" />
      <path d="M50 18 L80 62 H20 Z" fill="#25914b" />
      <path d="M50 6 L72 40 H28 Z" fill="#2fa85a" />
      <path d="M12 84 H88 L94 108 H6 Z" fill="#1a6a36" />
      <circle cx="36" cy="72" r="4" fill="#ff4d5e" />
      <circle cx="62" cy="54" r="4" fill="#ffd34d" />
      <circle cx="56" cy="92" r="4" fill="#60a5fa" />
      <circle cx="30" cy="96" r="3.5" fill="#ffd34d" />
      <circle cx="74" cy="96" r="3.5" fill="#ff4d5e" />
      <path
        d="M50 0 L53 7 L60 7 L54.5 11.5 L57 18 L50 14 L43 18 L45.5 11.5 L40 7 L47 7 Z"
        fill="#ffd34d"
      />
    </svg>
  );
}
