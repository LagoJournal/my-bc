/** What the agent's pictures are made of, from the same day as the dashboard. */
import type { Facts } from '../scripts/patterns';
import { showUsdc } from './day';
import { EVENTS, INVOICES } from './sample';

const paper = INVOICES[0]!;
export const facts: Facts = {
  lines: [`Invoice ${paper.number}`, paper.supplier, paper.lines, `${showUsdc(paper.amount)} USDC`, `Due ${paper.due}`],
  needed: [1, 3],
  recorded: EVENTS.map(({ invoiceHash, amount }) => ({ hash: invoiceHash, amount: Number(amount) / 1e6 })),
};
