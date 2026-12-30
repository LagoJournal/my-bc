/** One made-up day. Later these events come from the chain instead. */
import { hashOf } from './day.ts';
import type { ContractEvent, Invoice, Limits } from './events.ts';

const usdc = (amount: number) => BigInt(Math.round(amount * 100)) * 10_000n;
const time = (hour: number, minute: number) => hour * 60 + minute;

export const OPENS = time(9, 0);
export const NOW = time(14, 36);
export const CLOSES = time(15, 0);
export const LIMITS: Limits = { budget: usdc(10), payment: usdc(5) };

const paper: Invoice = { number: '104', supplier: 'Paper shop', amount: usdc(2.5), lines: '5 packs of paper at 0.50', due: '10 January' };
const print: Invoice = { number: '105', supplier: 'Print services', amount: usdc(5.5), lines: '110 flyers at 0.05', due: '12 January' };
const cloud: Invoice = { number: '106', supplier: 'Cloud hosting', amount: usdc(4), lines: '1 server, December', due: '5 January' };
const chairs: Invoice = { number: '107', supplier: 'Office chairs', amount: usdc(50), lines: '4 chairs at 12.50', due: '15 January' };
const coffee: Invoice = { number: '108', supplier: 'Coffee supplier', amount: usdc(2), lines: '1 bag of coffee', due: '20 January' };
const pens: Invoice = { number: '109', supplier: 'Paper shop', amount: usdc(1.2), lines: '6 pens at 0.20', due: '22 January' };
export const INVOICES = [paper, print, cloud, chairs, coffee, pens];

const about = (invoice: Invoice, at: number) => ({ at, amount: invoice.amount, invoiceHash: hashOf(invoice) });
export const EVENTS: ContractEvent[] = [
  { name: 'DebtRegistered', by: 'agent', ...about(paper, time(9, 20)) },
  { name: 'DebtPaid', by: 'agent', ...about(paper, time(9, 40)) },
  { name: 'DebtRegistered', by: 'agent', ...about(print, time(10, 5)) },
  { name: 'PaymentRefused', reason: 'over threshold', ...about(print, time(10, 24)) },
  { name: 'DebtRegistered', by: 'agent', ...about(cloud, time(10, 42)) },
  { name: 'DebtPaid', by: 'agent', ...about(cloud, time(11, 0)) },
  { name: 'DebtRegistered', by: 'owner', ...about(chairs, time(11, 45)) },
  { name: 'PaymentRefused', reason: 'over budget', ...about(chairs, time(12, 12)) },
  { name: 'DebtRegistered', by: 'agent', ...about(coffee, time(13, 20)) },
  { name: 'DebtRegistered', by: 'agent', ...about(pens, time(14, 6)) },
];
