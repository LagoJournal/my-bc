/** The wallet. It holds the agent's key and can sign three calls to one contract. Nothing can ask it for the key. */
import { createWalletClient, http, parseEventLogs, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import type { Claim } from './judge.ts';
import { abi, chain, contract } from './memory.ts';

const account = privateKeyToAccount(process.env.AGENT_KEY as Hex);
const signer = createWalletClient({ account, transport: http(process.env.RPC_URL) });

/** Waits until the transaction is on the chain, and returns the event it left. */
async function sent(transaction: Promise<Hex>) {
  const { status, logs } = await chain.waitForTransactionReceipt({ hash: await transaction });
  const event = parseEventLogs({ abi, logs })[0];
  if (status !== 'success' || !event) throw new Error('The contract stopped this transaction.');
  return event;
}

const call = { ...contract, chain: null };
export const wallet = {
  registerDebt: ({ supplier, amount, invoiceHash }: Claim) =>
    sent(signer.writeContract({ ...call, functionName: 'registerDebt', args: [supplier, amount, invoiceHash] })),
  holdInvoice: ({ supplier, amount, invoiceHash }: Claim, reason: string) =>
    sent(signer.writeContract({ ...call, functionName: 'holdInvoice', args: [supplier, amount, invoiceHash, reason] })),
  payDebt: ({ supplier, amount, invoiceHash }: Claim) =>
    sent(signer.writeContract({ ...call, functionName: 'payDebt', args: [supplier, amount, invoiceHash] })),
};
