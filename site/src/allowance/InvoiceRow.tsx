import { Button } from '@agustin/aqus';
import { showTime, showUsdc, type Row, type Status } from './day.ts';
import type { ContractEvent } from './events.ts';
import { LIMITS } from './sample.ts';
import { Mark, Track } from './Track.tsx';

const STATUS: Record<Status, string> = {
  'paid by agent': 'Paid',
  'paid by owner': 'Paid by you',
  'needs owner': 'Needs you',
  next: 'Agent pays next',
  waiting: 'Over today’s budget',
};

function say(event: ContractEvent) {
  if (event.name === 'PaymentRefused')
    return event.reason === 'over budget'
      ? `Refused: over the budget of ${showUsdc(LIMITS.budget)}`
      : `Refused: the agent only pays under ${showUsdc(LIMITS.payment)}`;
  return `${event.name === 'DebtPaid' ? 'Paid' : 'Registered'} by ${event.by === 'owner' ? 'you' : 'the agent'}`;
}

interface Props {
  row: Row;
  open: boolean;
  onToggle: () => void;
  onPay: () => void;
}

/** One invoice and its events. It opens in place, so the rest of the day stays where it was. */
export function InvoiceRow({ row: { invoice, events, sameFile, status }, open, onToggle, onPay }: Props) {
  const details = `invoice-${invoice.number}`;
  const hash = events[0]?.invoiceHash;
  return (
    <li>
      <button type="button" className="columns row agus-focusable" aria-expanded={open} aria-controls={details} onClick={onToggle}>
        <span className="who">
          <span className="number">{invoice.number}</span>
          <b>{invoice.supplier}</b>
          <span className="due">{invoice.due}</span>
          <span className="amount">{showUsdc(invoice.amount)}</span>
        </span>
        <Track events={events} />
        <span className={status === 'needs owner' ? 'status needs' : 'status'}>
          {STATUS[status]}
          <i className="ph ph-caret-down" aria-hidden="true" />
        </span>
      </button>
      <div className="details" id={details}>
        <div>
          <div className="facts">
            <div>
              <h2>Document</h2>
              <p>{invoice.lines}</p>
              <p>Due {invoice.due}</p>
            </div>
            <div>
              <h2>Same file?</h2>
              <p>{sameFile ? 'Yes, its hash is the one on the chain.' : 'No, its hash isn’t on the chain.'}</p>
              {hash && <code>{`${hash.slice(0, 8)}…${hash.slice(-6)}`}</code>}
            </div>
            <div>
              <h2>On the chain</h2>
              {events.map((event) => (
                <p className="event" key={event.name + event.at}>
                  <span className="number">{showTime(event.at)}</span>
                  <Mark name={event.name} />
                  <span>{say(event)}</span>
                </p>
              ))}
            </div>
            {status === 'needs owner' && (
              <Button variant="secondary" onClick={onPay}>
                Pay it yourself
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
