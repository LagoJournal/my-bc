/** Each invoice is a text file, with the supplier's signature in a file beside it. */
import { readdirSync, readFileSync } from 'node:fs';
import { keccak256, toHex, type Hex } from 'viem';

const FOLDER = process.env.INVOICES ?? 'invoices';
const names = () => readdirSync(FOLDER).filter((file) => file.endsWith('.txt')).map((file) => file.slice(0, -4));
const text = (name: string) => readFileSync(`${FOLDER}/${name}.txt`, 'utf8');

export const newInvoices = () => names().map((invoice) => ({ invoice, text: text(invoice) }));

export function open(name: string) {
  if (!names().includes(name)) throw new Error('There is no such invoice.');
  return {
    invoiceHash: keccak256(toHex(text(name))),
    signature: readFileSync(`${FOLDER}/${name}.sig`, 'utf8').trim() as Hex,
  };
}
