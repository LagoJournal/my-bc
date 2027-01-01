import { SegmentedControl, Wordmark } from '@agustin/aqus';
import '@agustin/aqus/styles.css';
import '@phosphor-icons/web/bold';
import '@phosphor-icons/web/regular';
import { useState } from 'react';
import { Budget } from './Budget.tsx';
import './dashboard.css';
import { isPaid, readDay, showUsdc, type Row } from './day.ts';
import type { ContractEvent } from './events.ts';
import { InvoiceRow } from './InvoiceRow.tsx';
import { EVENTS, INVOICES, LIMITS, NOW } from './sample.ts';
import { Moments } from './Moments.tsx';
import { Grid, Hours } from './Track.tsx';

const VIEWS = {
  All: () => true,
  'Needs you': (row: Row) => row.status === 'needs owner',
  Paid: (row: Row) => isPaid(row.status),
};
type View = keyof typeof VIEWS;

export function Dashboard() {
  const [events, setEvents] = useState<ContractEvent[]>(EVENTS);
  const [view, setView] = useState<View>('All');
  const [open, setOpen] = useState<string>();
  const { rows, steps, spent } = readDay(INVOICES, events, LIMITS);

  const shown = rows.filter(VIEWS[view]);
  const unpaid = rows.filter((row) => !isPaid(row.status));
  const owed = unpaid.reduce((sum, row) => sum + row.invoice.amount, 0n);

  function pay({ invoice: { amount }, events: own }: Row) {
    setEvents([...events, { name: 'DebtPaid', by: 'owner', at: NOW, amount, invoiceHash: own[0].invoiceHash }]);
    // The note around the dashboard answers with a wave.
    parent.postMessage({ paid: Number(amount) }, location.origin);
  }

  return (
    <main>
      <h1 className="unseen">Accounts payable</h1>
      <header>
        <Wordmark text="Allowanc" glyph="e" size={20} animate={false} />
        <p>Tuesday 29 December, sample data</p>
        <SegmentedControl
          aria-label="Invoices to show"
          size="sm"
          options={Object.keys(VIEWS)}
          value={view}
          onChange={(value) => setView(value as View)}
        />
      </header>

      <Moments rows={rows} steps={steps} onPay={pay} />

      <div className="day">
        <Grid />
        <Budget steps={steps} spent={spent} refused={events.filter((event) => event.name === 'PaymentRefused')} />
        <div className="columns head" aria-hidden="true">
          <span className="who">
            <span>No.</span>
            <span>Supplier</span>
            <span className="due">Due</span>
            <span className="amount">USDC</span>
          </span>
          <Hours />
          <span>Status</span>
        </div>
        <ol>
          {shown.map((row) => (
            <InvoiceRow
              key={row.invoice.number}
              row={row}
              open={open === row.invoice.number}
              onToggle={() => setOpen(open === row.invoice.number ? undefined : row.invoice.number)}
              onPay={() => pay(row)}
            />
          ))}
        </ol>
        {shown.length === 0 && <p className="none">Nothing needs you.</p>}
      </div>
      <p className="columns foot">
        <span className="who">
          <b>{unpaid.length} to pay</b>
          <b className="amount">{showUsdc(owed)}</b>
        </span>
      </p>
    </main>
  );
}
