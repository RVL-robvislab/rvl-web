type DocumentWithViewTransitions = Document & {
  startViewTransition?: unknown;
};

export function supportsViewTransitions(): boolean {
  const documentWithTransitions = document as DocumentWithViewTransitions;
  return (
    typeof documentWithTransitions.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
