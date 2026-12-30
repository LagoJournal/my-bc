/** Turns the contract's events into the day the panel draws. */
import { keccak256, stringToHex } from 'viem';
import type { ContractEvent, Invoice, Limits } from './events.ts';

/** The fingerprint of an invoice's text. Change one letter and it is another one. */
export const hashOf = (invoice: Invoice) =>
  keccak256(stringToHex([invoice.number, invoice.supplier, invoice.amount, invoice.lines, invoice.due].join('\n')));

export type Status = 'paid by agent' | 'paid by owner' | 'needs owner' | 'next' | 'waiting';
export const isPaid = (status: Status) => status === 'paid by agent' || status === 'paid by owner';
export interface Row {
  invoice: Invoice;
  events: ContractEvent[];
  /** Is this the same text that was registered? */
  sameFile: boolean;
  status: Status;
}
export interface Step {
  at: number;
  spent: bigint;
}

export function readDay(invoices: Invoice[], events: ContractEvent[], limits: Limits) {
  // Only the agent's payments use up the budget.
  const steps: Step[] = [];
  let spent = 0n;
  for (const event of events) {
    if (event.name !== 'DebtPaid' || event.by !== 'agent') continue;
    spent += event.amount;
    steps.push({ at: event.at, spent });
  }

  let left = limits.budget - spent;
  const rows = invoices.map((invoice): Row => {
    const hash = hashOf(invoice);
    const own = events.filter((event) => event.invoiceHash === hash);
    const paid = own.find((event) => event.name === 'DebtPaid');
    const refused = own.some((event) => event.name === 'PaymentRefused');
    let status: Status = 'waiting';
    if (paid) status = paid.by === 'agent' ? 'paid by agent' : 'paid by owner';
    else if (refused) status = 'needs owner';
    else if (invoice.amount < limits.payment && invoice.amount <= left) {
      status = 'next';
      left -= invoice.amount;
    }
    return { invoice, events: own, sameFile: own.some((event) => event.name === 'DebtRegistered'), status };
  });
  return { rows, steps, spent };
}

/** What the agent had spent by then. */
export const spentAt = (steps: Step[], at: number) => steps.findLast((step) => step.at <= at)?.spent ?? 0n;

/** Always written the same way, so the server and the browser agree. */
export const showUsdc = (raw: bigint) =>
  `${(raw / 1_000_000n).toLocaleString('en-US')}.${String((raw % 1_000_000n) / 10_000n).padStart(2, '0')}`;
export const showTime = (at: number) => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`;
