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
    // High hops: about the photo's own height (at least 80px).
    const height = Math.max(80, element.offsetHeight * 1.1);
    const period = 0.95; // seconds per hop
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
        // A real throw: a parabola each hop, so it hangs at the top and drops fast.
        const p = (((now - started) / 1000) % period) / period;
        lift = -height * 4 * p * (1 - p);
        // Squash a little when it hits the ground.
        const ground = Math.min(p, 1 - p);
        if (ground < 0.06) squash = 0.14 * (1 - ground / 0.06);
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
