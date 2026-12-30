/** One made-up day. Later these events come from the chain instead. */
import { hashOf } from './day.ts';
import type { ContractEvent, Invoice, Limits } from './events.ts';

const usdc = (amount: number) => BigInt(Math.round(amount * 100)) * 10_000n;
const time = (hour: number, minute: number) => hour * 60 + minute;

export const OPENS = time(9, 0);
export const NOW = time(14, 36);
export const CLOSES = time(16, 0);
export const LIMITS: Limits = { budget: usdc(1000), payment: usdc(400) };

const invoice = (number: string, supplier: string, amount: number, lines: string, due: string): Invoice => ({
  number,
  supplier,
  amount: usdc(amount),
  lines,
  due,
});
const paper = invoice('1041', 'Paper shop', 86.4, '24 packs of paper at 3.60', '8 Jan');
const hosting = invoice('1042', 'Cloud hosting', 240, '2 servers at 120.00, December', '5 Jan');
const flyers = invoice('1043', 'Print services', 430, '1,000 flyers at 0.43', '12 Jan');
const phone = invoice('1044', 'Phone line', 64.9, '1 line, December', '4 Jan');
const cleaning = invoice('1045', 'Cleaning', 180, '6 hours at 30.00', '9 Jan');
const chairs = invoice('1046', 'Office chairs', 1200, '8 chairs at 150.00', '15 Jan');
const courier = invoice('1047', 'Courier', 38.5, '7 parcels at 5.50', '11 Jan');
const accountant = invoice('1048', 'Accountant', 520, 'Monthly fee, December', '6 Jan');
const power = invoice('1049', 'Electricity', 210.35, '1,202 kWh at 0.175', '7 Jan');
const coffee = invoice('1050', 'Coffee supplier', 46, '4 bags at 11.50', '20 Jan');
const pens = invoice('1051', 'Paper shop', 72.8, '56 pens at 1.30', '22 Jan');
const licences = invoice('1052', 'Software licences', 150, '5 licences at 30.00', '18 Jan');
export const INVOICES = [paper, hosting, flyers, phone, cleaning, chairs, courier, accountant, power, coffee, pens, licences];

const about = (invoice: Invoice, at: number) => ({ at, amount: invoice.amount, invoiceHash: hashOf(invoice) });
export const EVENTS: ContractEvent[] = [
  { name: 'DebtRegistered', by: 'agent', ...about(paper, time(9, 8)) },
  { name: 'DebtRegistered', by: 'agent', ...about(hosting, time(9, 20)) },
  { name: 'DebtPaid', by: 'agent', ...about(paper, time(9, 26)) },
  { name: 'DebtPaid', by: 'agent', ...about(hosting, time(9, 44)) },
  { name: 'DebtRegistered', by: 'agent', ...about(flyers, time(9, 52)) },
  { name: 'PaymentRefused', reason: 'over threshold', ...about(flyers, time(10, 8)) },
  { name: 'DebtRegistered', by: 'agent', ...about(phone, time(10, 14)) },
  { name: 'DebtRegistered', by: 'agent', ...about(cleaning, time(10, 31)) },
  { name: 'DebtPaid', by: 'agent', ...about(phone, time(10, 34)) },
  { name: 'DebtPaid', by: 'agent', ...about(cleaning, time(10, 55)) },
  { name: 'DebtRegistered', by: 'owner', ...about(chairs, time(11, 6)) },
  { name: 'PaymentRefused', reason: 'over budget', ...about(chairs, time(11, 25)) },
  { name: 'DebtRegistered', by: 'agent', ...about(courier, time(11, 40)) },
  { name: 'DebtPaid', by: 'agent', ...about(courier, time(12, 2)) },
  { name: 'DebtRegistered', by: 'owner', ...about(accountant, time(12, 10)) },
  { name: 'DebtPaid', by: 'owner', ...about(accountant, time(12, 48)) },
  { name: 'DebtRegistered', by: 'agent', ...about(power, time(13, 2)) },
  { name: 'DebtPaid', by: 'agent', ...about(power, time(13, 24)) },
  { name: 'DebtRegistered', by: 'agent', ...about(coffee, time(13, 38)) },
  { name: 'DebtRegistered', by: 'agent', ...about(pens, time(14, 2)) },
  { name: 'DebtRegistered', by: 'agent', ...about(licences, time(14, 21)) },
];
