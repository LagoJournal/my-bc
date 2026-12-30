import { Wordmark } from '@agustin/aqus';
import { useState } from 'react';
import { Budget } from './Budget.tsx';
import { readDay } from './day.ts';
import type { ContractEvent } from './events.ts';
import { InvoiceRow } from './InvoiceRow.tsx';
import { EVENTS, INVOICES, LIMITS, NOW } from './sample.ts';
import { Hours, Mark } from './Track.tsx';

export function App() {
  const [events, setEvents] = useState<ContractEvent[]>(EVENTS);
  const [open, setOpen] = useState<string>();
  const { rows, steps, spent } = readDay(INVOICES, events, LIMITS);

  return (
    <main>
      <header>
        <Wordmark text="Allowanc" glyph="e" size={28} animate={false} />
        <h1>
          An AI agent pays the invoices.
          <br />
          The contract sets the limits.
        </h1>
        <p>One day of work, in USDC. The data is a sample.</p>
      </header>

      <div className="day">
        <Hours />
        <Budget steps={steps} spent={spent} refused={events.filter((event) => event.name === 'PaymentRefused')} />
        <ol>
          {rows.map((row) => (
            <InvoiceRow
              key={row.invoice.number}
              row={row}
              open={open === row.invoice.number}
              onToggle={() => setOpen(open === row.invoice.number ? undefined : row.invoice.number)}
              onPay={() => {
                const { amount } = row.invoice;
                const { invoiceHash } = row.events[0];
                setEvents([...events, { name: 'DebtPaid', by: 'owner', at: NOW, amount, invoiceHash }]);
              }}
            />
          ))}
        </ol>
      </div>

      <ul className="key">
        <li><Mark name="DebtRegistered" /> Registered</li>
        <li><Mark name="DebtPaid" /> Paid</li>
        <li><Mark name="PaymentRefused" /> Refused by the contract</li>
      </ul>
    </main>
  );
}
