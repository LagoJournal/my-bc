import type { APIRoute, GetStaticPaths } from 'astro';
import { scrollBar } from '../../cursors/bar';
import { inks } from '../../cursors/draw';
import { stylesheet } from '../../cursors/set';
import type { Icon } from '../../subjects';

export const getStaticPaths = (() => Object.keys(inks).map((icon) => ({ params: { icon } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const icon = params.icon as Icon;
  return new Response(stylesheet(icon) + scrollBar(icon), { headers: { 'Content-Type': 'text/css' } });
};
