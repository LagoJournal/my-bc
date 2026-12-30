/**
 * Tells when the lowest part of the window is over a picture marked `data-no-jar`,
 * so that whatever sits in the corners can stay away from it. Follows the reader to every page.
 */
export function watchCorner(tell: (away: boolean) => void) {
  let corner: IntersectionObserver | undefined;
  const settle = () => {
    corner?.disconnect();
    const behind = new Set<Element>();
    const pictures = document.querySelectorAll('[data-no-jar]');
    if (!pictures.length) tell(false);
    corner = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => (isIntersecting ? behind.add(target) : behind.delete(target)));
        tell(behind.size > 0);
      },
      { rootMargin: '-88% 0px 0px 0px' },
    );
    pictures.forEach((picture) => corner!.observe(picture));
  };
  // Right away, not once every picture has loaded: a slow one would keep the corners empty.
  settle();
  document.addEventListener('astro:after-swap', settle);
}
