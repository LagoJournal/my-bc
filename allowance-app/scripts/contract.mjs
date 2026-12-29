// Compiles the contract in ../agent-allowance and saves what the app needs from it: npm run contract
import { readFileSync, writeFileSync } from 'node:fs';
import solc from 'solc';

const file = 'src/AgentAllowance.sol';
const content = readFileSync(new URL(`../../agent-allowance/${file}`, import.meta.url), 'utf8');
const output = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: 'Solidity',
      sources: { [file]: { content } },
      settings: { evmVersion: 'prague', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
    }),
  ),
);
const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join('\n'));

const { abi, evm } = output.contracts[file].AgentAllowance;
writeFileSync(
  new URL('../src/contract/AgentAllowance.ts', import.meta.url),
  `// Made by "npm run contract" from agent-allowance/src/AgentAllowance.sol. Don't edit it by hand.
export const abi = ${JSON.stringify(abi, null, 2)} as const;

export const bytecode = '0x${evm.bytecode.object}';
`,
);
