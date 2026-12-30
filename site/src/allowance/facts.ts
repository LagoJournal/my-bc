/** What the agent's pictures are made of, from the same day as the dashboard. */
import { keccak256, stringToHex } from 'viem';
import type { Facts } from '../scripts/patterns';
import { hashOf, showUsdc } from './day';
import { EVENTS, INVOICES } from './sample';

const paper = INVOICES[0]!;
const shown = [`Invoice ${paper.number}`, paper.supplier, `${showUsdc(paper.amount)} USDC`, paper.lines, `Due ${paper.due}`];
// The same parts, in the same order, that make the invoice's hash.
const parts = [paper.number, paper.supplier, paper.amount, paper.lines, paper.due];
export const facts: Facts = {
  read: shown.map((text, i) => ({ text, hash: keccak256(stringToHex(parts.slice(0, i + 1).join('\n'))) })),
  recorded: EVENTS.filter(({ name }) => name === 'DebtRegistered').map(({ invoiceHash }) => invoiceHash),
};
if (facts.read.at(-1)!.hash !== hashOf(paper)) throw new Error('The last hash has to be the one of the whole invoice.');
