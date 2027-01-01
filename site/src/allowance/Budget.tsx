import { showUsdc, spentAt, type Step } from './day.ts';
import type { ContractEvent } from './events.ts';
import { CLOSES, LIMITS, NOW, OPENS } from './sample.ts';
import { Mark, x } from './Track.tsx';

const TOP = Number(LIMITS.budget) * 1.3; // room above the budget, for what goes past it
export const y = (raw: bigint) => 100 - Math.min(100, (Number(raw) / TOP) * 100);

/** The line of what the agent has spent, from the opening until now. */
export const climb = (steps: Step[]) => `M0 100${steps.map((step) => `H${step.at - OPENS}V${y(step.spent)}`).join('')}H${NOW - OPENS}`;

/** What the agent has spent, climbing towards its budget. A payment over the budget shoots past the line. */
export function Budget({ steps, spent, refused }: { steps: Step[]; spent: bigint; refused: ContractEvent[] }) {
  const width = CLOSES - OPENS;
  const path = climb(steps);
  const over = refused.filter((event) => spentAt(steps, event.at) + event.amount > LIMITS.budget);
  const left = LIMITS.budget - spent;

  return (
    <section className="columns budget" aria-label={`The agent has spent ${showUsdc(spent)} of its ${showUsdc(LIMITS.budget)} budget today.`}>
      <p className="limit-label">
        <b>{showUsdc(LIMITS.budget)}</b>
        <span>agent’s daily budget</span>
      </p>
      <div className="axis chart">
        <svg viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true">
          <path className="area" d={`${path}V100Z`} />
          <path className="spent" d={path} />
        </svg>
        <span className="limit" style={{ top: `${y(LIMITS.budget)}%` }} />
        {over.map((event) => (
          <div key={event.at}>
            <span className="shoot" style={{ ...x(event.at), bottom: `${100 - y(spentAt(steps, event.at))}%` }} />
            <span className="mark top" style={x(event.at)}>
              <Mark name="PaymentRefused" />
            </span>
            <p className="attempt" style={x(event.at)}>
              {showUsdc(event.amount)}
            </p>
          </div>
        ))}
      </div>
      <p className="spent-label" style={{ '--y': `${y(spent)}%` } as React.CSSProperties}>
        <b>{showUsdc(spent)} spent</b>
        <span>{showUsdc(left)} left</span>
      </p>
    </section>
  );
}
