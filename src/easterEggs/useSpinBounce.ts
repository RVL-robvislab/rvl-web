import { useEffect, useRef, useState, type RefObject } from "react";

/** Degrees per second for each press of + / −. */
const SPEED_STEP = 90;
const SPEED_LIMIT = 1800;
export const START_SPEED = 180;

/*
 * Spins and/or bounces an element (the professor's photo) while the toys are
 * on. Writes the transform straight onto the element each frame, so React
 * doesn't re-render 60 times a second. While spinning, + speeds it up and −
 * slows it down (past zero it turns the other way). Turning a toy off puts the
 * element back exactly as it was.
 */
export function useSpinBounce(
  target: RefObject<HTMLElement | null>,
  spinning: boolean,
  bouncing: boolean,
) {
  const [speed, setSpeed] = useState(START_SPEED);
  const speedRef = useRef(START_SPEED);
  const angle = useRef(0);

  // Spinning off = rotation reset: next time it starts upright at the start speed.
  useEffect(() => {
    if (spinning) return;
    angle.current = 0;
    speedRef.current = START_SPEED;
    setSpeed(START_SPEED);
  }, [spinning]);

  useEffect(() => {
    if (!spinning) return;
    const onKey = (event: KeyboardEvent) => {
      const field = event.target as HTMLElement | null;
      if (field?.closest("input, textarea, select, [contenteditable]")) return;
      let step = 0;
      if (event.key === "+" || event.key === "=") step = SPEED_STEP;
      else if (event.key === "-" || event.key === "_") step = -SPEED_STEP;
      if (!step) return;
      event.preventDefault();
      const next = Math.max(
        -SPEED_LIMIT,
        Math.min(SPEED_LIMIT, speedRef.current + step),
      );
      speedRef.current = next;
      setSpeed(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [spinning]);

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    if (!spinning && !bouncing) {
      element.style.transform = "";
      return;
    }
    const height = Math.max(28, element.offsetHeight * 0.35);
    const period = 0.75; // seconds per hop
    let frame = 0;
    let last = performance.now();
    const started = last;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (spinning) angle.current = (angle.current + speedRef.current * dt) % 360;
      let lift = 0;
      let squash = 0;
      if (bouncing) {
        const phase = Math.abs(Math.sin((Math.PI * (now - started)) / 1000 / period));
        lift = -height * phase;
        // Squash a little when it hits the ground.
        if (phase < 0.18) squash = 0.12 * (1 - phase / 0.18);
      }
      element.style.transform =
        `translateY(${lift.toFixed(1)}px) ` +
        `scale(${(1 + squash).toFixed(3)}, ${(1 - squash).toFixed(3)}) ` +
        `rotate(${angle.current.toFixed(1)}deg)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      element.style.transform = "";
    };
  }, [target, spinning, bouncing]);

  return speed;
}
