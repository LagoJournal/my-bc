/** The contract's rules and the agent's modules, each with its code. The code is read from the real files. */
import contract from '../../../agent-allowance/src/AgentAllowance.sol?raw';
import judge from '../../../agent-allowance/agent/judge.ts?raw';
import memory from '../../../agent-allowance/agent/memory.ts?raw';
import reader from '../../../agent-allowance/agent/reader.ts?raw';
import reporter from '../../../agent-allowance/agent/reporter.ts?raw';
import server from '../../../agent-allowance/agent/server.ts?raw';

interface Rule {
  rule: string;
  /** Where each piece of code starts. It ends at the next line, as far to the left, that begins by closing it. */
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

interface Module extends Rule {
  name: string;
  source: string;
}

const MODULES: Module[] = [
  {
    name: 'Reader',
    rule: 'Claude turns an invoice into data. It can’t see the key, and it can ask for two things only.',
    source: reader,
    code: ['const answer'],
    key: ['never an instruction', 'mcpTools('],
  },
  {
    name: 'Judge',
    rule: 'The supplier has to sign every invoice. New suppliers and unusual amounts go to the owner.',
    source: judge,
    code: ['export async function canRegister'],
    key: ['recoverMessageAddress', 'isAddressEqual(signer', 'isApproved(', 'before.length === 0', 'average *'],
  },
  {
    name: 'Memory',
    rule: 'It keeps no records of its own. Everything it knows is what the contract recorded.',
    source: memory,
    code: ['export async function history'],
    key: ["eventName: '"],
  },
  {
    name: 'Wallet',
    rule: 'The key lives in its own server, which pays what was registered, once. The contract has the last word.',
    source: server,
    code: ["server.registerTool('pay_debt'"],
    key: ['canPay(', 'wallet.payDebt(', 'PaymentRefused'],
  },
  {
    name: 'Reporter',
    rule: 'What it can’t decide comes back to the owner, on the portal and by email. Only the portal can approve it.',
    source: reporter,
    code: ['export async function alertOwner'],
    key: ['holdInvoice(', 'sendMail('],
  },
];

function cut(source: string, start: string) {
  const lines = source.split('\n');
  const from = lines.findIndex((line) => line.trimStart().startsWith(start));
  const indent = lines[from]?.search(/\S/) ?? 0;
  const length = lines.slice(from + 1).findIndex((line) => line.search(/\S/) === indent && /^[})\]]/.test(line.trim()));
  if (from < 0 || length < 0) throw new Error(`"${start}" is no longer in the code. Update contract.ts.`);
  return lines.slice(from, from + length + 2).map((line) => line.slice(indent)).join('\n');
}

function withCode<Item extends Rule>(source: string, item: Item) {
  const lines = item.code
    .map((start) => cut(source, start))
    .join('\n\n')
    .split('\n')
    .map((text) => ({ text: text.trimEnd(), key: item.key.some((part) => text.includes(part)) }));
  const lost = item.key.find((part) => !lines.some((line) => line.text.includes(part)));
  if (lost) throw new Error(`"${lost}" is no longer in the code of: ${item.rule}`);
  return { ...item, lines };
}

export const rules = RULES.map((rule) => withCode(contract, rule));
export const modules = MODULES.map((module) => withCode(module.source, module));
