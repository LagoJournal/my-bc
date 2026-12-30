import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashOf, readDay, showUsdc, spentAt } from './day.ts';
import type { ContractEvent } from './events.ts';
import { EVENTS, INVOICES, LIMITS } from './sample.ts';

const statuses = (events: ContractEvent[], limits = LIMITS) => readDay(INVOICES, events, limits).rows.map((row) => row.status);

test('the sample day', () => {
  assert.deepEqual(statuses(EVENTS), ['paid by agent', 'needs owner', 'paid by agent', 'needs owner', 'next', 'next']);
});

test("the sample day keeps the contract's rules", () => {
  let spent = 0n;
  for (const event of EVENTS) {
    if (event.name === 'DebtRegistered') continue;
    const reason = spent + event.amount > LIMITS.budget ? 'over budget' : event.amount >= LIMITS.payment ? 'over threshold' : undefined;
    if (event.name === 'PaymentRefused') assert.equal(event.reason, reason);
    else {
      assert.equal(reason, undefined);
      spent += event.amount;
    }
  }
  assert.equal(spent, 6_500_000n);
});

test("the owner's payment closes the invoice and leaves the agent's budget alone", () => {
  const chairs = INVOICES[3];
  const paid: ContractEvent = { name: 'DebtPaid', by: 'owner', at: 900, amount: chairs.amount, invoiceHash: hashOf(chairs) };
  const day = readDay(INVOICES, [...EVENTS, paid], LIMITS);
  assert.equal(day.rows[3].status, 'paid by owner');
  assert.equal(day.spent, 6_500_000n);
});

test('the agent only pays next what still fits in the budget', () => {
  assert.deepEqual(statuses(EVENTS, { ...LIMITS, budget: 9_000_000n }).slice(4), ['next', 'waiting']);
});

test('an edited invoice no longer matches the chain', () => {
  const edited = INVOICES.map((invoice) => (invoice.number === '107' ? { ...invoice, lines: '3 chairs at 12.50' } : invoice));
  assert.equal(readDay(edited, EVENTS, LIMITS).rows[3].sameFile, false);
});

test('spending at a moment, and amounts', () => {
  const { steps } = readDay(INVOICES, EVENTS, LIMITS);
  assert.deepEqual([500, 580, 700].map((at) => spentAt(steps, at)), [0n, 2_500_000n, 6_500_000n]);
  assert.equal(showUsdc(1_200_000n), '1.20');
});
