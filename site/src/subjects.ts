/**
 * What a note is about. Its subject decides which picture of Agustín's Mii goes in the browser tab.
 * For a new subject, add a line here and its files to public/icons.
 */
export const subjects = {
  /** Green tube light, like an old screen. */
  AI: 'fluorescent',
  /** Over exposed on white, so part of the face is hidden in plain sight. */
  Cryptography: 'bleached',
  /** Under an open sky, where everyone can see. */
  Blockchain: 'sky',
  /** Amber, the colour of a warning light. */
  Security: 'lamp',
} as const;

export type Subject = keyof typeof subjects;

/** The home is not about one subject, so it has its own: the night light of its close up. */
export type Icon = (typeof subjects)[Subject] | 'night';
