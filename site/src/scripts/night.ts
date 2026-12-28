/**
 * The light of a set: one lamp that crosses the picture once, from the first minute to the last,
 * through the colours of a night. It is the player's time bar.
 */
import type { Colour, Light, Shot } from './mii';

const colour = (hex: string): Colour => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as Colour;
const night = '#17282e';
/** Sunset, coral, street lamps, tube light, before dawn, morning. From dark to bright. */
const COLOURS = [
  [night, '#43281f', '#b9562a', '#f59a4b', '#ffd9ae', '#fff4e6'],
  [night, '#40262a', '#a83a32', '#e8705c', '#fbc4b2', '#fff1ea'],
  [night, '#3a3a24', '#b07a12', '#ffc52e', '#ffe79a', '#fff8dc'],
  [night, '#1f3d33', '#3f8a5c', '#8fd08a', '#dcf5c8', '#f8ffee'],
  [night, '#1d3a42', '#3f7f88', '#a4d2d2', '#eef6ef', '#fbfdf6'],
  [night, '#3b4c55', '#7f9bb0', '#b9d0e2', '#e8f0f5', '#ffffff'],
].map((inks) => inks.map(colour));

const mix = (a: Colour, b: Colour, part: number) => a.map((n, i) => n + (b[i]! - n) * part) as Colour;

/** `heard` is how much of the set has played, from 0 to 1. */
export function lightAt(heard: number): Light {
  const place = Math.min(COLOURS.length - 1, Math.max(0, heard * COLOURS.length - 0.5));
  const from = Math.min(COLOURS.length - 2, Math.floor(place));
  const inks = COLOURS[from]!.map((ink, i) => mix(ink, COLOURS[from + 1]![i]!, place - from));
  const high = Math.sin(Math.PI * heard);
  return {
    lamp: [-1.15 + 2.3 * heard, 0.3 + 0.25 * high, 0.3 + 0.35 * high],
    inks,
    stops: [0, 0.14, 0.4, 0.62, 0.86, 1],
    haze: 1,
    across: heard,
  };
}

const css = (ink: Colour) => `rgb(${ink.map((n) => Math.round(n * 255)).join(' ')})`;
/** The numbers stand in the same light: brightest, middle and farthest from the lamp. */
export const numbersIn = ({ inks }: Light) => [css(inks[5]!), css(inks[4]!), css(mix(inks[3]!, inks[4]!, 0.35))];

/** On the sleeve: the side of his head, with the headphones in front. */
export const SLEEVE: Shot = {
  picture: { width: 720, height: 900 },
  lens: 13, from: [-4.9, 2.05, 4.3], to: [-0.2, 2.44, 0.12], tilt: -0.24, near: 4.2, far: 9,
  focus: 0.565, falloff: 14,
};
/** Full screen: lying back. */
export const LYING_BACK: Shot = {
  picture: { width: 1440, height: 900 },
  shift: 150,
  stacked: { below: 760, across: 900, most: 1 },
  lens: 11.6, from: [-2.2, 3.6, 6], to: [-0.3, 3.02, 0], tilt: 1.22, near: 4.6, far: 9.5,
  focus: 0.463, falloff: 14,
};
