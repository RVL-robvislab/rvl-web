import type { CSSProperties } from "react";
import styles from "./Professor.module.css";

/*
 * The professor in the Tetris well: his face, cut from his photo, on a bold
 * stick-figure body, all CSS. One cell wide, standing on the bottom of the cell
 * at (x, y); the body and head rise above it. Arms and legs have two segments
 * (upper arm and forearm, thigh and shin) so elbows and knees bend.
 *
 * Where he is comes in as pixels with how long to glide there, so the owner
 * decides how a move looks: a walk, a climb (eased up), a fall (eased in).
 * Sideways and up/down glide separately, so a fall off a ledge arcs.
 *
 * Moods:
 *   idle    standing, breathing, looking around
 *   walk    strolling
 *   worry   the falling piece will land on him: hurrying, looking up, sweating
 *   panic   ... and it is close: running, arms up, dripping sweat
 *   climb   hand over hand up the wall beside him, out of a pit
 *   fall    in the air: arms up, knees up
 *   land    squash and stretch as he lands
 *   squash  a piece locked on him: flattened, limbs splayed
 *   dizzy   just dropped back in: wobbling, stars round his head
 */
export type Mood =
  "idle" | "walk" | "worry" | "panic" | "climb" | "fall" | "land" | "squash" | "dizzy";

export default function Professor({
  photo,
  unit,
  x,
  y,
  xMs,
  yMs,
  yEase,
  dir,
  mood,
  stride,
  paused,
}: {
  photo: string;
  /** One cell, in pixels: everything is drawn in multiples of it. */
  unit: number;
  x: number;
  y: number;
  xMs: number;
  yMs: number;
  yEase: string;
  dir: 1 | -1;
  mood: Mood;
  /** Milliseconds per step, for the walk cycle's speed. */
  stride: number;
  paused: boolean;
}) {
  const limb = (part: "arm" | "leg", side: "near" | "far") => (
    <span className={`${styles.limb} ${styles[part]} ${styles[side]}`}>
      <span className={styles.lower} />
    </span>
  );
  return (
    <div
      className={styles.track}
      style={{
        width: unit,
        height: unit,
        transform: `translateX(${x}px)`,
        transition: `transform ${xMs}ms linear`,
      }}
    >
      <div
        className={styles.lift}
        style={{
          transform: `translateY(${y}px)`,
          transition: `transform ${yMs}ms ${yEase}`,
        }}
      >
        <div
          className={styles.figure}
          data-mood={mood}
          data-paused={paused || undefined}
          style={
            {
              "--u": `${unit}px`,
              "--dir": dir,
              "--stride": `${stride}ms`,
            } as CSSProperties
          }
          aria-hidden="true"
        >
          <span className={styles.shadow} />
          <div className={styles.body}>
            {limb("arm", "far")}
            {limb("leg", "far")}
            <span className={styles.spine} />
            {limb("leg", "near")}
            {limb("arm", "near")}
          </div>
          <span
            className={styles.head}
            style={{ backgroundImage: `url("${photo}")` }}
          />
          <span className={styles.sweat} />
          <div className={styles.stars}>
            <div className={styles.orbit}>
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
