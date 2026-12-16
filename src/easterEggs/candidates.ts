/*
 * The photos the lab games play with: every current member's photo on the
 * page (marked `data-ball`, see PersonCard) and the professor's (`data-ball="cue"`).
 */
export interface Candidate {
  id: string;
  cue: boolean;
  name: string;
  src: string;
  photo: HTMLImageElement;
}

/** Every member photo laid out on the page, and the professor's. */
export function gatherCandidates(): Candidate[] {
  return [...document.querySelectorAll<HTMLImageElement>("img[data-ball]")]
    .filter((photo) => photo.getClientRects().length > 0)
    .map((photo) => ({
      id: photo.dataset.ballId ?? photo.src,
      cue: photo.dataset.ball === "cue",
      name: photo.dataset.name ?? "",
      src: photo.currentSrc || photo.src,
      photo,
    }));
}
