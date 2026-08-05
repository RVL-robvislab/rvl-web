import { type RefObject, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { hasHorizontalScrollAncestor } from "../utils/interaction";
import { supportsViewTransitions } from "../utils/viewTransitions";

type Gesture = {
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  locked: boolean;
};

type SwipeOptions = {
  previousPath: string | null;
  nextPath: string | null;
  reducedMotion: boolean;
};

export function useSwipeNavigate(
  mainRef: RefObject<HTMLElement>,
  { previousPath, nextPath, reducedMotion }: SwipeOptions,
) {
  const navigate = useNavigate();

  useEffect(() => {
    const element = mainRef.current;
    if (!element || (!previousPath && !nextPath)) return;

    let gesture: Gesture | null = null;
    let settleTimer = 0;

    const clearVisualState = () => {
      element.removeAttribute("data-swiping");
      element.removeAttribute("data-swipe-settling");
      element.style.removeProperty("--swipe-x");
    };

    const settle = () => {
      element.setAttribute("data-swipe-settling", "true");
      element.removeAttribute("data-swiping");
      element.style.setProperty("--swipe-x", "0px");
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(clearVisualState, 190);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (touch.clientX <= 20 || touch.clientX >= window.innerWidth - 20) return;
      if (hasHorizontalScrollAncestor(event.target, element)) return;

      window.clearTimeout(settleTimer);
      clearVisualState();
      gesture = {
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: event.timeStamp,
        lastX: touch.clientX,
        locked: false,
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!gesture || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - gesture.startX;
      const dy = touch.clientY - gesture.startY;
      gesture.lastX = touch.clientX;

      if (!gesture.locked) {
        if (Math.abs(dy) > 24 && Math.abs(dy) >= Math.abs(dx)) {
          gesture = null;
          return;
        }
        if (Math.abs(dx) <= 24 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
        gesture.locked = true;
      }

      event.preventDefault();
      if (reducedMotion) return;
      const hasDestination = dx < 0 ? Boolean(nextPath) : Boolean(previousPath);
      const visualDx = hasDestination ? dx : dx * 0.18;
      element.setAttribute("data-swiping", "true");
      element.style.setProperty("--swipe-x", `${visualDx}px`);
    };

    const finishGesture = (event: TouchEvent, cancelled = false) => {
      if (!gesture) return;
      const current = gesture;
      gesture = null;
      if (!current.locked || event.changedTouches.length === 0) {
        clearVisualState();
        return;
      }

      const touch = event.changedTouches[0];
      const dx = touch.clientX - current.startX;
      const elapsed = Math.max(1, event.timeStamp - current.startTime);
      const velocity = Math.abs(dx) / elapsed;
      const destination = dx < 0 ? nextPath : previousPath;
      const accepted =
        !cancelled &&
        Boolean(destination) &&
        (Math.abs(dx) > window.innerWidth * 0.25 || velocity > 0.5);

      if (!accepted || !destination) {
        if (reducedMotion) clearVisualState();
        else settle();
        return;
      }

      const useViewTransition = supportsViewTransitions();
      if (!reducedMotion && useViewTransition) {
        document.documentElement.dataset.swipeTransition = "true";
        document.documentElement.style.setProperty("--swipe-offset", `${dx}px`);
        window.setTimeout(() => {
          delete document.documentElement.dataset.swipeTransition;
          document.documentElement.style.removeProperty("--swipe-offset");
        }, 500);
      }
      navigate(destination, { viewTransition: useViewTransition });
    };

    const onTouchEnd = (event: TouchEvent) => finishGesture(event);
    const onTouchCancel = (event: TouchEvent) => finishGesture(event, true);

    element.addEventListener("touchstart", onTouchStart, { passive: true });
    element.addEventListener("touchmove", onTouchMove, { passive: false });
    element.addEventListener("touchend", onTouchEnd, { passive: true });
    element.addEventListener("touchcancel", onTouchCancel, { passive: true });

    return () => {
      window.clearTimeout(settleTimer);
      clearVisualState();
      element.removeEventListener("touchstart", onTouchStart);
      element.removeEventListener("touchmove", onTouchMove);
      element.removeEventListener("touchend", onTouchEnd);
      element.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [mainRef, navigate, nextPath, previousPath, reducedMotion]);
}
