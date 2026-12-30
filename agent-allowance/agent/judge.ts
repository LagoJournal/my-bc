/** The judge. These rules are code, so no invoice can talk its way around them. */
import { isAddressEqual, recoverMessageAddress, type Address, type Hex } from 'viem';
import { history, limits, isApproved } from './memory.ts';

export interface Claim {
  supplier: Address;
  amount: bigint;
  invoiceHash: Hex;
}
export type Verdict = { say: 'yes' } | { say: 'refuse' | 'ask the owner'; why: string };

const yes: Verdict = { say: 'yes' };
const refuse = (why: string): Verdict => ({ say: 'refuse', why });
const askOwner = (why: string): Verdict => ({ say: 'ask the owner', why });

export async function canRegister({ supplier, amount, invoiceHash }: Claim, signature: Hex): Promise<Verdict> {
  const signer = await recoverMessageAddress({ message: { raw: invoiceHash }, signature });
  if (!isAddressEqual(signer, supplier)) return refuse('This supplier did not sign this invoice.');
  if (!(await isApproved(signer))) return refuse('This supplier is not approved.');

  const { registered, held, paid } = await history();
  if ([...registered, ...held].some((event) => event.invoiceHash === invoiceHash)) return refuse('This invoice was already handled.');

  const before = paid.filter((event) => isAddressEqual(event.supplier, supplier));
  if (before.length === 0) return askOwner('This is the first invoice from this supplier.');

  const { maxIncrease, registerLimit } = await limits();
  const average = before.reduce((sum, event) => sum + event.amount, 0n) / BigInt(before.length);
  if (amount * 100n > average * (100n + maxIncrease)) return askOwner(`This is more than ${maxIncrease}% above the usual amount.`);
  if (amount >= registerLimit) return askOwner('This is over what the agent can register.');
  return yes;
}

export async function canPay({ supplier, amount, invoiceHash }: Claim): Promise<Verdict> {
  const { registered, paid } = await history();
  const debt = registered.find((event) => event.invoiceHash === invoiceHash);
  if (!debt) return refuse('This invoice was never registered, or it changed.');
  if (!isAddressEqual(supplier, debt.supplier) || amount !== debt.amount) return refuse('This is not what was registered.');
  if (paid.some((event) => event.invoiceHash === invoiceHash)) return refuse('This invoice is already paid.');
  return yes;
}
