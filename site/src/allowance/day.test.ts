import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashOf, momentsOf, readDay, showUsdc, spentAt } from './day.ts';
import type { ContractEvent } from './events.ts';
import { EVENTS, INVOICES, LIMITS } from './sample.ts';

const statuses = (events: ContractEvent[], limits = LIMITS) => readDay(INVOICES, events, limits).rows.map((row) => row.status);

test('the sample day', () => {
  assert.deepEqual(statuses(EVENTS), [
    'paid by agent', 'paid by agent', 'needs owner', 'paid by agent', 'paid by agent', 'needs owner',
    'paid by agent', 'paid by owner', 'paid by agent', 'next', 'next', 'waiting',
  ]);
});

test("the sample day keeps the contract's rules", () => {
  let spent = 0n;
  for (const event of EVENTS) {
    if (event.name === 'DebtRegistered' || (event.name === 'DebtPaid' && event.by === 'owner')) continue;
    const reason = spent + event.amount > LIMITS.budget ? 'over budget' : event.amount >= LIMITS.payment ? 'over threshold' : undefined;
    if (event.name === 'PaymentRefused') assert.equal(event.reason, reason);
    else {
      assert.equal(reason, undefined);
      spent += event.amount;
    }
  }
  assert.equal(spent, 820_150_000n);
});

test("the owner's payment closes the invoice and leaves the agent's budget alone", () => {
  const chairs = INVOICES[5];
  const paid: ContractEvent = { name: 'DebtPaid', by: 'owner', at: 900, amount: chairs.amount, invoiceHash: hashOf(chairs) };
  const day = readDay(INVOICES, [...EVENTS, paid], LIMITS);
  assert.equal(day.rows[5].status, 'paid by owner');
  assert.equal(day.spent, 820_150_000n);
});

test('the moments of the day stay in order when the owner pays a refused invoice', () => {
  const chairs = INVOICES[5];
  const paid: ContractEvent = { name: 'DebtPaid', by: 'owner', at: 876, amount: chairs.amount, invoiceHash: hashOf(chairs) };
  const [before, after] = [EVENTS, [...EVENTS, paid]].map((events) => momentsOf(readDay(INVOICES, events, LIMITS).rows));
  assert.deepEqual(before.map(({ row }) => row.invoice.number), after.map(({ row }) => row.invoice.number));
  assert.deepEqual([before[5].at, before[5].refusal, after[5].row.status], [685, 'over budget', 'paid by owner']);
});

test('the agent only pays next what still fits in the budget', () => {
  assert.deepEqual(statuses(EVENTS, { ...LIMITS, budget: 900_000_000n }).slice(9), ['next', 'waiting', 'waiting']);
});

test('an edited invoice no longer matches the chain', () => {
  const edited = INVOICES.map((invoice) => (invoice.number === '1046' ? { ...invoice, lines: '6 chairs at 150.00' } : invoice));
  assert.equal(readDay(edited, EVENTS, LIMITS).rows[5].sameFile, false);
});

test('spending at a moment, and amounts', () => {
  const { steps } = readDay(INVOICES, EVENTS, LIMITS);
  assert.deepEqual([500, 580, 700].map((at) => spentAt(steps, at)), [0n, 86_400_000n, 571_300_000n]);
  assert.equal(showUsdc(1_200_050_000n), '1,200.05');
});
