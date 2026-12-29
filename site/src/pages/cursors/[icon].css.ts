import type { APIRoute, GetStaticPaths } from 'astro';
import { inks } from '../../cursors/draw';
import { stylesheet } from '../../cursors/set';
import type { Icon } from '../../subjects';

export const getStaticPaths = (() => Object.keys(inks).map((icon) => ({ params: { icon } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => new Response(stylesheet(params.icon as Icon), { headers: { 'Content-Type': 'text/css' } });
