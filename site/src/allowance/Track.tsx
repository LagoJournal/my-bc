/** Everything that sits on the day's time axis. The budget and each invoice use the same one. */
import { LiquidBubble } from '@agustin/aqus';
import type { CSSProperties } from 'react';
import { showTime } from './day.ts';
import type { ContractEvent } from './events.ts';
import { CLOSES, NOW, OPENS } from './sample.ts';

export const percent = (at: number) => ((at - OPENS) / (CLOSES - OPENS)) * 100;
/** Where a moment falls on the axis. */
export const x = (at: number): CSSProperties => ({ left: `${percent(at)}%` });
export const across = (from: number, to: number): CSSProperties => ({ left: `${percent(from)}%`, width: `${percent(to) - percent(from)}%` });

export function Mark({ name }: { name: ContractEvent['name'] }) {
  if (name === 'DebtRegistered') return <LiquidBubble className="hollow" size={13} variant="outline" color="var(--text)" animate={false} />;
  if (name === 'DebtPaid') return <LiquidBubble size={14} color="var(--accent)" animate={false} />;
  return <i className="ph-bold ph-x" aria-hidden="true" />;
}

/** An invoice's life: from the moment it's registered until it's paid, or until now. */
export function Track({ events }: { events: ContractEvent[] }) {
  if (events.length === 0) return <span className="track" />;
  const paid = events.find((event) => event.name === 'DebtPaid');
  return (
    <span className="track" aria-hidden="true">
      <span className={paid ? 'life' : 'life waiting'} style={across(events[0].at, paid?.at ?? NOW)} />
      {events.map((event) => (
        <span className="mark" key={event.name + event.at} style={x(event.at)}>
          <Mark name={event.name} />
        </span>
      ))}
    </span>
  );
}

const HOURS = Array.from({ length: (CLOSES - OPENS) / 60 + 1 }, (_, i) => OPENS + i * 60);

/** The hours, written along the axis. */
export const Hours = () => (
  <span className="axis hours">
    {HOURS.map((at) => (
      <span key={at} style={x(at)}>
        {showTime(at)}
      </span>
    ))}
  </span>
);

/** A line for each hour and one for now, behind the whole day. */
export const Grid = () => (
  <div className="columns grid" aria-hidden="true">
    <div className="axis">
      {HOURS.map((at) => (
        <span key={at} style={x(at)} />
      ))}
      <span className="now" style={x(NOW)} />
    </div>
  </div>
);
