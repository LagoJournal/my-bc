import { Button, Slider } from '@agustin/aqus';
import { useState } from 'react';
import { climb, y } from './Budget.tsx';
import { momentsOf, showTime, showUsdc, spentAt, type Moment, type Row, type Step } from './day.ts';
import { CLOSES, LIMITS, OPENS } from './sample.ts';
import { Hours, Mark, percent, x } from './Track.tsx';

function tell({ at, row, refusal }: Moment, steps: Step[]) {
  const budget = showUsdc(LIMITS.budget);
  if (row.status === 'paid by agent') return `The agent paid it. It has now spent ${showUsdc(spentAt(steps, at))} of its ${budget} for today.`;
  if (row.status === 'paid by owner')
    return refusal
      ? 'The contract refused the agent, so you paid it yourself. The agent’s budget stays the same.'
      : 'You paid it yourself, so the agent’s budget stays the same.';
  if (row.status === 'next') return 'The agent registered it, and pays it next.';
  if (row.status === 'waiting') return 'The agent registered it, but there isn’t enough budget left for it today.';
  return refusal === 'over budget'
    ? 'The agent tried to pay it. The contract refused, because it would go past the budget.'
    : `The agent tried to pay it. The contract refused, because the agent only pays under ${showUsdc(LIMITS.payment)}.`;
}

/** The day on a phone: one invoice at a time, at the moment it was paid or refused. */
export function Moments({ rows, steps, onPay }: { rows: Row[]; steps: Step[]; onPay: (row: Row) => void }) {
  const moments = momentsOf(rows);
  // It opens on the payment that would go past the budget, because that is the idea of the whole thing.
  const [index, setIndex] = useState(() => moments.findIndex((moment) => moment.refusal === 'over budget'));
  const moment = moments[index];
  const { at, row, refusal } = moment;
  const before = moments[index - 1];
  const after = moments[index + 1];

  const spent = spentAt(steps, at);
  const reach = y(spent + row.invoice.amount); // how high a refused payment would have gone
  const path = climb(steps);

  const nearest = (time: number) =>
    moments.reduce((best, { at }, i) => (Math.abs(at - time) < Math.abs(moments[best].at - time) ? i : best), 0);
  const step = (by: number) => setIndex(Math.min(moments.length - 1, Math.max(0, index + by)));

  return (
    <section className="moments" aria-label="The day, one invoice at a time">
      <div className="chart">
        <svg className="later" viewBox={`0 0 ${CLOSES - OPENS} 100`} preserveAspectRatio="none" aria-hidden="true">
          <path className="spent" d={path} />
        </svg>
        <svg
          className="so-far"
          viewBox={`0 0 ${CLOSES - OPENS} 100`}
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ clipPath: `inset(-4px ${100 - percent(at)}% -4px -4px)` }}
        >
          <path className="area" d={`${path}V100Z`} />
          <path className="spent" d={path} />
        </svg>
        <span className="limit" style={{ top: `${y(LIMITS.budget)}%` }} />
        <p className="limit-label" style={{ top: `${y(LIMITS.budget)}%` }}>
          {showUsdc(LIMITS.budget)} USDC budget
        </p>
        {row.status === 'paid by agent' && (
          <span className="mark" style={{ ...x(at), top: `${y(spent)}%` }}>
            <Mark name="DebtPaid" />
          </span>
        )}
        {refusal && (
          <div key={index}>
            <span className="shoot" style={{ ...x(at), top: `${reach}%`, bottom: `${100 - y(spent)}%` }} />
            <span className="mark" style={{ ...x(at), top: `${reach}%` }}>
              <Mark name="PaymentRefused" />
            </span>
          </div>
        )}
      </div>

      {/* Aqus's slider only listens to a mouse, so it's the picture, and a real one on top takes touch and keys. */}
      <div className="scrub">
        <div aria-hidden="true">
          <Slider value={at} min={OPENS} max={CLOSES} />
        </div>
        <input
          type="range"
          min={OPENS}
          max={CLOSES}
          value={at}
          aria-label="Time of day"
          aria-valuetext={`${showTime(at)}, ${row.invoice.supplier}`}
          onChange={(event) => setIndex(nearest(Number(event.target.value)))}
          onKeyDown={(event) => {
            const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
            if (!by) return;
            event.preventDefault();
            step(by);
          }}
        />
      </div>
      <Hours />

      <div className="moment" aria-live="polite">
        <p className="number">{showTime(at)}</p>
        <h2>
          <span>{row.invoice.supplier}</span>
          <span>{showUsdc(row.invoice.amount)}</span>
        </h2>
        <p className="tell">{tell(moment, steps)}</p>
      </div>
      <div className="act">
        {row.status === 'needs owner' && (
          <Button variant="secondary" onClick={() => onPay(row)}>
            Pay it yourself
          </Button>
        )}
      </div>

      <nav aria-label="Invoices of the day">
        <button type="button" className="agus-focusable" disabled={!before} onClick={() => step(-1)}>
          {before && <><i className="ph ph-caret-left" aria-hidden="true" /> <span className="unseen">Before: </span>{before.row.invoice.supplier}</>}
        </button>
        <span>{index + 1} of {moments.length}</span>
        <button type="button" className="agus-focusable" disabled={!after} onClick={() => step(1)}>
          {after && <><span className="unseen">After: </span>{after.row.invoice.supplier} <i className="ph ph-caret-right" aria-hidden="true" /></>}
        </button>
      </nav>
    </section>
  );
}
