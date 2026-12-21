import { type RefObject, useEffect } from "react";

/*
 * Keyboard focus for the game overlays. They (and the right-click PlayMenu
 * that opens over them) are portals on <body>, outside the app's #root, so
 * making #root inert keeps Tab inside the game without trapping the menu — a
 * native modal <dialog> would make that menu unreachable. Focus moves into the
 * game on open and back to where it was on close.
 */
let open = 0;

// Where focus was last inside the page itself. The game usually opens from the
// PlayMenu, whose buttons are gone by the time the game closes, so focus goes
// back here (the photo the menu came from) instead.
let lastPageFocus: HTMLElement | null = null;
document.addEventListener("focusin", (event) => {
  if (document.getElementById("root")?.contains(event.target as Node)) {
    lastPageFocus = event.target as HTMLElement;
  }
});

export function useModalFocus(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = document.getElementById("root");
    const returnTo = lastPageFocus;
    open += 1;
    root?.setAttribute("inert", "");

    const container = ref.current;
    // The name field when there is one (the pickers), else the first control.
    const first =
      container?.querySelector<HTMLElement>("input") ??
      container?.querySelector<HTMLElement>("button:not([disabled]), [href]");
    (first ?? container)?.focus({ preventScroll: true });

    return () => {
      open -= 1;
      if (open === 0) root?.removeAttribute("inert");
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, [ref]);
}
