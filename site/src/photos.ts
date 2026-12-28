import type { ImageMetadata } from 'astro';
import clock from './assets/photos/clock-reflection.jpg';
import colonnade from './assets/photos/colonnade.jpg';
import column from './assets/photos/column.jpg';
import lamps from './assets/photos/lamps.jpg';
import ramp from './assets/photos/ramp.jpg';
import spires from './assets/photos/spires.jpg';
import tower from './assets/photos/tower-shadow.jpg';
import warehouse from './assets/photos/warehouse.jpg';

/** Agustín's photos in the gallery, in the order they hang on the wall. */
export interface Photo {
  photo: ImageMetadata;
  alt: string;
  /** The part its channel shows. Opened, the whole photo is seen. */
  position: string;
}

export const photos: Photo[] = [
  { photo: clock, alt: 'An old clock tower reflected in the dark glass of a modern building', position: '50% 26%' },
  { photo: lamps, alt: 'Yellow street lamps floating in a dark blue night', position: '30% 30%' },
  { photo: tower, alt: 'A tall red building cut diagonally by a deep shadow', position: '50% 38%' },
  { photo: spires, alt: 'Roofs with spires in silhouette against an orange sunset', position: '50% 22%' },
  { photo: colonnade, alt: 'Red columns on both sides of a dark arch', position: '50% 45%' },
  { photo: column, alt: 'A concrete column seen from below against a blue sky', position: '50% 50%' },
  { photo: warehouse, alt: 'A warehouse with round and arched windows in evening light', position: '50% 58%' },
  { photo: ramp, alt: 'A white ramp crossing a pale building', position: '50% 50%' },
];
