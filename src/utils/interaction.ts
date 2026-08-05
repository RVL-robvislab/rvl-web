export function hasHorizontalScrollAncestor(
  target: EventTarget | null,
  boundary: HTMLElement,
): boolean {
  let element = target instanceof Element ? target : null;

  while (element) {
    const style = window.getComputedStyle(element);
    const canScroll = /^(auto|overlay|scroll)$/u.test(style.overflowX);
    if (canScroll && element.scrollWidth > element.clientWidth + 1) return true;
    if (element === boundary) break;
    element = element.parentElement;
  }

  return false;
}
