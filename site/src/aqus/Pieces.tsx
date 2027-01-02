/** Aqus's real pieces, as they come from the library, placed over the graphs of its note. */
import {
  Alert, Avatar, Badge, Button, Card, GlassPanel, IconButton, LiquidBubble, Pagination, Skeleton, Spinner, Switch,
} from '@agustin/aqus';
import '@agustin/aqus/styles.css';
import '@phosphor-icons/web/regular';
import { useState } from 'react';

const Plus = () => <i className="ph ph-plus" aria-hidden="true" />;

/** Everything round that shares the drop. */
export function Round() {
  const [on, setOn] = useState(true);
  const [page, setPage] = useState(3);
  return (
    <>
      <div><Avatar name="Agustín Lago" size={104} status="online" /></div>
      <div><Switch checked={on} onChange={() => setOn(!on)} aria-label="A switch to try" /></div>
      <div><Spinner size={96} /></div>
      <div><Badge tone="accent" dot>In progress</Badge></div>
      <div><IconButton variant="filled" size="lg" label="Add"><Plus /></IconButton></div>
      <div><Pagination page={page} total={7} onChange={setPage} /></div>
    </>
  );
}

const COLOURS = [
  ['accent', 'You choose this one'], ['accent-hover', 'Hover'], ['accent-light', 'Light'], ['accent-mid', 'Mid'], ['accent-text', 'Text'],
  ['accent-glow', 'Glow'], ['accent-glass', 'Glass'], ['focus-ring', 'Focus'], ['on-accent', 'On top'],
] as const;
export function Colours() {
  return COLOURS.map(([token, name], i) => (
    <div key={token}>
      <LiquidBubble size={i ? 84 : 168} glossy={false} animate={false} color={`var(--${token})`} />
      <span className="label">{name}</span>
    </div>
  ));
}

export const Action = () => <Button variant="primary" size="lg">Save changes</Button>;
export const Target = () => <IconButton variant="filled" size="md" label="Add"><Plus /></IconButton>;
export const Waiting = () => <Spinner size={60} />;

export const States = () => (
  <>
    <Card><strong>No projects yet</strong><p>Create your first to get started.</p></Card>
    <Card><div className="lines"><Skeleton width="60%" height={14} /><Skeleton width="92%" height={12} /><Skeleton width="78%" height={12} /></div></Card>
    <Alert tone="danger" title="Couldn’t save">Check your connection and try again.</Alert>
    <Alert tone="success" title="Changes saved">Your project is up to date.</Alert>
  </>
);

export const Frame = () => (
  <>
    <GlassPanel radius="lg">
      <div className="menu"><strong>Aqus</strong><span>Projects</span><span>Clients</span><span>Reports</span><LiquidBubble size={30} /></div>
    </GlassPanel>
    <Card><strong>What you came to read</strong><p>Flat background, calm text, nothing moving behind it. The frame does the talking so this part doesn’t have to.</p></Card>
  </>
);
