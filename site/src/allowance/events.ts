/** What the AgentAllowance contract records. The panel works out everything it shows from this and the invoices. */
import type { Hash } from 'viem';

interface Recorded {
  /** Minutes since midnight. */
  at: number;
  invoiceHash: Hash;
  /** In USDC's own units: 1 USDC is 1000000. */
  amount: bigint;
}
export type ContractEvent =
  | (Recorded & { name: 'DebtRegistered'; by: Payer })
  | (Recorded & { name: 'DebtPaid'; by: Payer })
  | (Recorded & { name: 'PaymentRefused'; reason: 'over budget' | 'over threshold' });
export type Payer = 'owner' | 'agent';

export interface Limits {
  /** The most the agent can spend in a day. */
  budget: bigint;
  /** The agent's payments have to be under this. */
  payment: bigint;
}

export interface Invoice {
  number: string;
  supplier: string;
  amount: bigint;
  lines: string;
  due: string;
}
