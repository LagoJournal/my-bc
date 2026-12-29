/** What the numbers in the contract mean today. The contract decides; this only explains it. */
import { zeroAddress, type Address } from 'viem';

export interface Rules {
  owner: Address;
  agent: Address;
  budget: bigint;
  spent: bigint;
  lastDay: bigint;
  payLimit: bigint;
  registerLimit: bigint;
  balance: bigint;
}

const DAY = 86400;
/** The contract only resets `spent` on the agent's next payment, so yesterday's number can still be there. */
export function spentToday({ spent, lastDay }: Pick<Rules, 'spent' | 'lastDay'>, now = Date.now()) {
  const today = BigInt(Math.floor(now / 1000 / DAY));
  return today > lastDay ? 0n : spent;
}

export function leftToday(rules: Pick<Rules, 'spent' | 'lastDay' | 'budget'>, now?: number) {
  const left = rules.budget - spentToday(rules, now);
  return left > 0n ? left : 0n;
}

/** Everything that stops the agent from paying right now. */
export function missing(rules: Rules) {
  const list: string[] = [];
  if (rules.agent === zeroAddress) list.push('an agent');
  if (rules.budget === 0n) list.push('a daily budget');
  if (rules.payLimit === 0n) list.push('a payment limit');
  if (rules.balance === 0n) list.push('test USDC in the contract');
  return list;
}
