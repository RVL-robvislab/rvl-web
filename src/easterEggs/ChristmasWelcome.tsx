import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { isChristmasSeason } from "./season";
import styles from "./ChristmasWelcome.module.css";

/** How long the decorations stay, in ms (then they fade and are removed). */
const SHOW_MS = 10_000;
const FADE_MS = 900;

/** Once per page load: navigating inside the site doesn't bring them back. */
let played = false;

/** Flat, muted holiday colours. */
const BULBS = ["#c8323f", "#2f7d5b", "#e2a93b", "#f3efe6"];

/*
 * A small Christmas welcome when the site is opened in December, drawn flat
 * like a holiday doodle: a string of lights along the top, soft snow, and a
 * little scene along the bottom — snowy hills, pines, and the lab's robot
 * building a snowman. It lasts about ten seconds, then fades out and removes
 * itself. No part takes the pointer, nothing loops forever, and with reduced
 * motion only the finished scene shows, still.
 */
export default function ChristmasWelcome() {
  const [on, setOn] = useState(() => !played && isChristmasSeason());
  const [fading, setFading] = useState(false);
  const [flakes] = useState(() =>
    Array.from({ length: 36 }, (_, index) => ({
      key: index,
      left: Math.random() * 100,
      size: 3 + Math.random() * 5,
      delay: Math.random() * 4,
      duration: 6 + Math.random() * 3,
      drift: -30 + Math.random() * 60,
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

  const bulbs = 24;
  const step = 1200 / bulbs;
  const wire =
    "M0 4 " +
    Array.from({ length: bulbs }, (_, index) => {
      const x = index * step;
      return `Q ${x + step / 2} 22 ${x + step} 4`;
    }).join(" ");

  return createPortal(
    <div
      className={`${styles.layer} ${fading ? styles.fading : ""}`}
      aria-hidden="true"
    >
      {/* String of lights: a gently sagging wire with flat round bulbs. */}
      <svg className={styles.lights} viewBox="0 0 1200 40" preserveAspectRatio="none">
        <path
          d={wire}
          fill="none"
          stroke="#3a4a42"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className={styles.bulbs}>
        {Array.from({ length: bulbs }, (_, index) => (
          <span
            key={index}
            className={`${styles.bulb} ${index % 2 ? styles.bulbB : ""}`}
            style={{
              left: `${((index + 0.5) / bulbs) * 100}%`,
              background: BULBS[index % BULBS.length],
            }}
          />
        ))}
      </div>

      {flakes.map((flake) => (
        <span
          key={flake.key}
          className={styles.flake}
          style={{
            left: `${flake.left}%`,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animationDelay: `${flake.delay}s`,
            animationDuration: `${flake.duration}s`,
            ["--drift" as string]: `${flake.drift}px`,
          }}
        />
      ))}

      <div className={styles.bottom}>
        <Scene />
      </div>
    </div>,
    document.body,
  );
}

/*
 * Snowy hills and pines, and the lab's robot building a snowman, about eight
 * seconds from start to finish (timings in ChristmasWelcome.module.css):
 * it rolls to the snow pile, scoops a ball, brings it back and sets it on the
 * snowman's base; does the same for the head (the face and scarf appear);
 * tosses the hat on; then backs off and waves. All flat shapes.
 *
 * Three layers share one vertical scale (170 units = the strip's height, y from
 * -30 to 140), so nothing is ever cropped: the hills stretch to any width, the
 * pines sit at the sides, and the snowman and robot keep their proportions in
 * the middle, with room above for the hat toss.
 */
function Scene() {
  return (
    <div className={styles.scene}>
      <svg className={styles.hills} viewBox="0 70 1200 70" preserveAspectRatio="none">
        <path
          d="M0 96 C 160 70, 300 74, 420 92 S 700 70, 860 88 S 1100 72, 1200 84 V140 H0 Z"
          fill="#e9eef5"
        />
        <path
          d="M0 112 C 200 96, 380 100, 560 112 S 900 98, 1200 108 V140 H0 Z"
          fill="#ffffff"
        />
      </svg>

      <svg className={styles.pinesLeft} viewBox="20 -30 260 170">
        <Pine x={70} y={110} scale={1} />
        <Pine x={128} y={116} scale={0.7} />
        <Pine x={240} y={104} scale={0.85} />
      </svg>
      <svg className={styles.pinesRight} viewBox="910 -30 260 170">
        <Pine x={960} y={106} scale={0.8} />
        <Pine x={1060} y={112} scale={1.05} />
        <Pine x={1130} y={118} scale={0.65} />
      </svg>

      <svg className={styles.stage} viewBox="390 -30 320 170">
        {/* The snow pile the robot scoops from. */}
        <path
          d="M440 121 C 448 98, 476 92, 494 104 C 504 98, 516 106, 520 121 Z"
          fill="#dbe4ef"
        />
        <path
          d="M444 118 C 450 100, 474 96, 490 106 C 500 101, 510 108, 512 118 Z"
          fill="#ffffff"
        />
        <path
          d="M440 121 C 448 98, 476 92, 494 104 C 504 98, 516 106, 520 121 Z"
          fill="none"
          stroke={SNOW_LINE}
          strokeWidth="1.5"
        />

        {/* Snowman, built up in stages. */}
        <g transform="translate(560 54)">
          <Snowball cx={0} cy={48} r={24} />
          <g className={styles.middle}>
            <path
              d="M-15 12 L-32 2"
              stroke="#7a5a3a"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M15 12 L32 4"
              stroke="#7a5a3a"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <Snowball cx={0} cy={14} r={17} />
            <circle cx="0" cy="9" r="1.8" fill="#2b3440" />
            <circle cx="0" cy="18" r="1.8" fill="#2b3440" />
          </g>
          <g className={styles.head}>
            <Snowball cx={0} cy={-15} r={12} />
            <circle cx="-4" cy="-17" r="1.6" fill="#2b3440" />
            <circle cx="4" cy="-17" r="1.6" fill="#2b3440" />
            <path d="M0 -14 L10 -12 L0 -11 Z" fill="#e2833b" />
          </g>
          <g className={styles.scarf}>
            <path
              d="M-11 -3 H11"
              stroke="#c8323f"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M6 -3 L9 7"
              stroke="#c8323f"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
          <g className={styles.hat}>
            <rect x="-10" y="-29" width="20" height="4" rx="1.5" fill="#2b3440" />
            <rect x="-6" y="-41" width="12" height="13" rx="2" fill="#2b3440" />
          </g>
        </g>

        {/* A small present beside the pile. */}
        <g transform="translate(408 108)">
          <rect x="0" y="0" width="14" height="11" rx="1.5" fill="#2f7d5b" />
          <rect x="5.5" y="0" width="3" height="11" fill="#e2a93b" />
          <path
            d="M7 0 C 3 -5, 0 -2, 7 0 C 14 -2, 11 -5, 7 0"
            fill="none"
            stroke="#e2a93b"
            strokeWidth="1.6"
          />
        </g>

        {/* The lab's robot, on treads, with a camera-eye head. */}
        <g transform="translate(640 50)">
          <g className={styles.robot}>
            {/* Snowballs it carries above its head. */}
            <g className={styles.carryMiddle}>
              <Snowball cx={0} cy={-26} r={17} />
            </g>
            <g className={styles.carryHead}>
              <Snowball cx={0} cy={-22} r={12} />
            </g>
            <rect x="-16" y="30" width="32" height="26" rx="7" fill="#3467f4" />
            <rect x="-19" y="56" width="38" height="11" rx="5.5" fill="#26344f" />
            <circle cx="-11" cy="61.5" r="3" fill="#7f8aa3" />
            <circle cx="0" cy="61.5" r="3" fill="#7f8aa3" />
            <circle cx="11" cy="61.5" r="3" fill="#7f8aa3" />
            <rect
              x="-18"
              y="2"
              width="36"
              height="26"
              rx="9"
              fill="#dfe7ff"
              stroke="#26344f"
              strokeWidth="2"
            />
            <g className={styles.eye}>
              <circle cx="0" cy="15" r="8" fill="#26344f" />
              <circle cx="0" cy="15" r="4" fill="#7fa1ff" />
              <circle cx="2" cy="13" r="1.4" fill="#ffffff" />
            </g>
            <path d="M0 2 V-6" stroke="#26344f" strokeWidth="2" />
            <circle cx="0" cy="-8" r="3" fill="#c8323f" />
            <path
              className={styles.armLeft}
              d="M-16 36 L-26 48"
              stroke="#26344f"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              className={styles.armRight}
              d="M16 36 L26 48"
              stroke="#26344f"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}

const SNOW_LINE = "#8fa1b8";

/** A snowball that reads on a white page: shaded lower-right, outlined. */
function Snowball({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#d3ddea" />
      <circle cx={cx - r * 0.14} cy={cy - r * 0.14} r={r * 0.84} fill="#ffffff" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={SNOW_LINE} strokeWidth="1.5" />
    </g>
  );
}

function Pine({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-3" y="-8" width="6" height="10" fill="#7a5a3a" />
      <path d="M0 -70 L24 -26 H-24 Z" fill="#2f7d5b" />
      <path d="M0 -52 L30 -6 H-30 Z" fill="#26694c" />
      <path d="M0 -70 L24 -26 H0 Z M0 -52 L30 -6 H0 Z" fill="#1f5940" opacity="0.35" />
      <path d="M-10 -44 L0 -60 L10 -44 Z" fill="#ffffff" opacity="0.85" />
    </g>
  );
}
