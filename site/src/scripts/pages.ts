/**
 * Moves between pages without stopping the music. Only the page is replaced: the player, the jar and the scroll bar
 * are never touched, because SoundCloud's frame would load again if it moved.
 */
import { swapFunctions } from 'astro:transitions/client';

const STAYS = '.player, .jar, .scroll-bar';

document.addEventListener('astro:before-swap', (event) => {
  const next = event.newDocument;
  // Between the two sides of a note, the colours turn instead of the page coming into focus.
  const [from, to] = [event.from, event.to].map(({ pathname }) => pathname.split('/').filter(Boolean));
  if (from[0] === to[0] && from.length + to.length === 3) next.documentElement.dataset.flip = '';
  event.swap = () => {
    swapFunctions.deselectScripts(next);
    swapFunctions.swapRootAttributes(next);
    swapFunctions.swapHeadElements(next);
    const restoreFocus = swapFunctions.saveFocus();
    const { body } = document;
    [...body.childNodes].forEach((node) => (node instanceof Element && node.matches(STAYS)) || node.remove());
    next.querySelectorAll(STAYS).forEach((copy) => copy.remove());
    body.className = next.body.className;
    body.prepend(...next.body.childNodes);
    restoreFocus();
  };
});
