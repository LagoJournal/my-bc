/** The memory. The agent keeps no records of its own: everything it knows is on the chain. */
import { createPublicClient, http, parseAbi, type Address } from 'viem';

export const abi = parseAbi([
  'function registerDebt(address supplier, uint256 amount, bytes32 invoiceHash)',
  'function holdInvoice(address supplier, uint256 amount, bytes32 invoiceHash, string reason)',
  'function payDebt(address supplier, uint256 amount, bytes32 invoiceHash)',
  'function whitelist(address supplier) view returns (bool)',
  'function maxIncrease() view returns (uint256)',
  'function thrl_register() view returns (uint256)',
  'event DebtRegistered(address indexed supplier, uint256 amount, bytes32 invoiceHash, address by)',
  'event DebtPaid(address indexed supplier, uint256 amount, bytes32 invoiceHash, address by)',
  'event PaymentRefused(address indexed supplier, uint256 amount, bytes32 invoiceHash, string reason)',
  'event InvoiceHeld(address indexed supplier, uint256 amount, bytes32 invoiceHash, string reason)',
]);
export const contract = { address: process.env.ALLOWANCE as Address, abi };
export const chain = createPublicClient({ transport: http(process.env.RPC_URL) });

export async function history() {
  const from = { ...contract, fromBlock: BigInt(process.env.FIRST_BLOCK ?? 0), strict: true } as const;
  const [registered, held, paid] = await Promise.all([
    chain.getContractEvents({ ...from, eventName: 'DebtRegistered' }),
    chain.getContractEvents({ ...from, eventName: 'InvoiceHeld' }),
    chain.getContractEvents({ ...from, eventName: 'DebtPaid' }),
  ]);
  return {
    registered: registered.map((event) => event.args),
    held: held.map((event) => event.args),
    paid: paid.map((event) => event.args),
  };
}

export const isApproved = (supplier: Address) => chain.readContract({ ...contract, functionName: 'whitelist', args: [supplier] });

export async function limits() {
  const [maxIncrease, registerLimit] = await Promise.all([
    chain.readContract({ ...contract, functionName: 'maxIncrease' }),
    chain.readContract({ ...contract, functionName: 'thrl_register' }),
  ]);
  return { maxIncrease, registerLimit };
}
