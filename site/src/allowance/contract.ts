/** The contract's rules, each with the code that enforces it. The code is read from the contract itself. */
import source from '../../../agent-allowance/src/AgentAllowance.sol?raw';

interface Rule {
  rule: string;
  /** Where each piece of code starts. It ends at the next closing brace on its own line. */
  code: string[];
  /** Parts of the lines that do the work. The rest is dimmed. */
  key: string[];
}

const RULES: Rule[] = [
  {
    rule: 'Only the owner chooses the agent and approves suppliers.',
    code: ['modifier onlyOwner', 'function setAgent', 'function setSupplier'],
    key: ['require(', 'external onlyOwner'],
  },
  {
    rule: 'The agent registers debts for approved suppliers, and only small ones. The big ones need the owner.',
    code: ['function registerDebt'],
    key: ['require(', 'thrl_register', 'revert('],
  },
  {
    rule: 'The agent pays inside a daily budget, and never too much at once. The owner has no limit.',
    code: ['function _spend'],
    key: ['== agent', '> budget', '>= thrl_pay'],
  },
  {
    rule: 'A refused payment stops, but it isn’t undone. Undoing it would erase the event that says why.',
    code: ['function payDebt'],
    key: ['!_spend'],
  },
  {
    rule: 'Only the owner takes money out.',
    code: ['function withdraw'],
    key: ['external onlyOwner'],
  },
];

function cut(start: string) {
  const from = source.indexOf(start);
  const to = source.indexOf('\n}', from);
  if (from < 0 || to < 0) throw new Error(`"${start}" is no longer in AgentAllowance.sol. Update contract.ts.`);
  return source.slice(from, to + 2);
}

export const rules = RULES.map(({ rule, code, key }) => {
  const lines = code
    .map(cut)
    .join('\n\n')
    .split('\n')
    .map((text) => ({ text: text.trimEnd(), key: key.some((part) => text.includes(part)) }));
  const lost = key.find((part) => !lines.some((line) => line.text.includes(part)));
  if (lost) throw new Error(`"${lost}" is no longer in the code of: ${rule}`);
  return { rule, lines };
});
