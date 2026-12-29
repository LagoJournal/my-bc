/** The cursors as pictures, drawn when the site is built. Safari blurs a cursor that is an SVG, so they are PNG. */
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { inks, picture, type Drawing } from '../../../cursors/draw';
import { pictures, SIZE } from '../../../cursors/set';
import type { Icon } from '../../../subjects';

interface Props {
  drawing: Drawing;
  turn: number;
  scale: number;
}

export const getStaticPaths = (() =>
  Object.keys(inks).flatMap((icon) =>
    pictures.flatMap(({ name, drawing, turn }) =>
      [1, 2].map((scale) => ({ params: { icon, picture: scale === 1 ? name : `${name}@2x` }, props: { drawing, turn, scale } })),
    ),
  )) satisfies GetStaticPaths;

export const GET: APIRoute<Props> = async ({ params, props: { drawing, turn, scale } }) => {
  // Drawn four times larger, then reduced, which keeps the thin lines smooth.
  const large = new TextEncoder().encode(picture(drawing, params.icon as Icon, turn, SIZE * scale * 4));
  const png = await sharp(large).resize(SIZE * scale).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
