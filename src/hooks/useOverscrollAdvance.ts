import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supportsViewTransitions } from "../utils/viewTransitions";
import { useReducedMotion } from "./useReducedMotion";

function atDocumentBottom(): boolean {
  const scroller = document.scrollingElement ?? document.documentElement;
  return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
}

function pixelDelta(event: WheelEvent): number {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return event.deltaY * 16;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return event.deltaY * window.innerHeight;
  }
  return event.deltaY;
}

export function useOverscrollAdvance(nextPath: string | null): number {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(0);
    if (!nextPath || reducedMotion) return;

    let amount = 0;
    let accumulating = false;
    let triggered = false;
    let resetTimer = 0;
    let lastInputAt = performance.now();

    const reset = () => {
      amount = 0;
      accumulating = false;
      window.clearTimeout(resetTimer);
      setProgress(0);
    };

    const onScroll = () => {
      lastInputAt = performance.now();
      if (!atDocumentBottom()) reset();
    };

    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      const idleFor = now - lastInputAt;
      lastInputAt = now;

      if (event.deltaY < 0) {
        reset();
        return;
      }
      if (event.deltaY === 0 || !atDocumentBottom() || triggered) {
        if (!atDocumentBottom()) reset();
        return;
      }
      if (!accumulating) {
        if (idleFor < 150) return;
        accumulating = true;
      }

      const threshold = Math.min(window.innerHeight * 0.4, 320);
      amount += Math.max(0, pixelDelta(event));
      const nextProgress = Math.min(1, amount / threshold);
      setProgress(nextProgress);

      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(reset, 400);
      if (amount < threshold) return;

      triggered = true;
      window.clearTimeout(resetTimer);
      navigate(nextPath, { viewTransition: supportsViewTransitions() });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.clearTimeout(resetTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
    };
  }, [navigate, nextPath, reducedMotion]);

  return progress;
}
