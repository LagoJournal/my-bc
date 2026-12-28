/**
 * The favicons: Agustín's Mii, photographed five ways. The files are in public/icons.
 * Each page picks the one that fits its topic. The home is always `night`, the light of its close up.
 */
export type Icon =
  /** Colour slide film under a blue sky. */
  | 'sky'
  /** One cold ink, over exposed on white. */
  | 'bleached'
  /** The same ink at night. */
  | 'night'
  /** Printed on the lamp yellow. */
  | 'lamp'
  /** Green tube light, looking away. */
  | 'fluorescent';
