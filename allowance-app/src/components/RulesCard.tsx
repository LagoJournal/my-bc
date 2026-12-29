import { Button, Card, Stack } from '@agustin/aqus';
import { useState } from 'react';
import { zeroAddress, type Address } from 'viem';
import { useConfig } from 'wagmi';
import { writeContract } from 'wagmi/actions';
import { readAddress, readUsdc, shortAddress, showUsdc } from '../amounts.ts';
import { CHAIN_ID } from '../chain.ts';
import { abi } from '../contract/AgentAllowance.ts';
import type { Rules } from '../rules.ts';
import { Ask } from './Ask.tsx';

const LIMITS = [
  {
    name: 'Daily budget',
    save: 'Save budget',
    why: 'The most it can spend in a day. Days start at midnight UTC.',
    key: 'budget',
    set: 'setBudget',
    show: (raw: bigint) => `${showUsdc(raw)} USDC`,
  },
  {
    name: 'Payment limit',
    save: 'Save limit',
    why: 'It can make payments under this amount. The rest are yours.',
    key: 'payLimit',
    set: 'setPayThreshold',
    show: (raw: bigint) => `Under ${showUsdc(raw)} USDC`,
  },
  {
    name: 'Debt limit',
    save: 'Save limit',
    why: 'It can register debts under this amount.',
    key: 'registerLimit',
    set: 'setRegThreshold',
    show: (raw: bigint) => `Under ${showUsdc(raw)} USDC`,
  },
] as const;

interface Props {
  address: Address;
  rules: Rules;
  isOwner: boolean;
  onDone: (message: string) => void;
}

/** The limits the contract holds. The owner changes them one by one, each with its own transaction. */
export function RulesCard({ address, rules, isOwner, onDone }: Props) {
  const config = useConfig();
  const [asking, setAsking] = useState<'agent' | (typeof LIMITS)[number]>();
  const contract = { address, abi, chainId: CHAIN_ID } as const;
  const close = () => setAsking(undefined);

  const hasAgent = rules.agent !== zeroAddress;
  return (
    <Card>
      <Stack gap={4}>
        <h2>Rules for the agent</h2>
        <dl className="rows">
          <Rule
            name="Agent"
            why="The wallet your agent signs with."
            value={hasAgent ? shortAddress(rules.agent) : undefined}
            onChange={isOwner ? () => setAsking('agent') : undefined}
          />
          {LIMITS.map((limit) => (
            <Rule
              key={limit.key}
              name={limit.name}
              why={limit.why}
              value={rules[limit.key] > 0n ? limit.show(rules[limit.key]) : undefined}
              onChange={isOwner ? () => setAsking(limit) : undefined}
            />
          ))}
        </dl>
      </Stack>
      {asking === 'agent' && (
        <Ask
          title="Set the agent"
          label="Agent's address"
          hint="Use a separate wallet for it, never your own."
          placeholder="0x…"
          action="Save agent"
          read={(typed) => {
            const agent = readAddress(typed);
            if (!agent) return 'That isn’t an address. It starts with 0x and has 42 characters.';
            if (agent === rules.owner) return 'That’s your own wallet, and the limits don’t apply to it. Use another one.';
            return { value: agent };
          }}
          send={(agent) => writeContract(config, { ...contract, functionName: 'setAgent', args: [agent] })}
          onDone={(agent) => onDone(`Agent set to ${shortAddress(agent)}`)}
          onClose={close}
        />
      )}
      {asking && asking !== 'agent' && (
        <Ask
          title={asking.name}
          label="Amount in USDC"
          hint={asking.why}
          placeholder="5.00"
          inputMode="decimal"
          action={asking.save}
          read={(typed) => {
            const amount = readUsdc(typed);
            return amount === undefined ? 'Write the amount like 12.50, with 6 decimals at most.' : { value: amount };
          }}
          send={(amount) => writeContract(config, { ...contract, functionName: asking.set, args: [amount] })}
          onDone={(amount) => onDone(`${asking.name} set to ${showUsdc(amount)} USDC`)}
          onClose={close}
        />
      )}
    </Card>
  );
}

function Rule({ name, why, value, onChange }: { name: string; why: string; value?: string; onChange?: () => void }) {
  return (
    <div className="row">
      <dt>
        {name}
        <span className="muted">{why}</span>
      </dt>
      <dd>
        <span className={value ? 'value' : 'muted'}>{value ?? 'Not set'}</span>
        {onChange && (
          <Button variant="ghost" onClick={onChange} aria-label={`${value ? 'Change' : 'Set'} ${name.toLowerCase()}`}>
            {value ? 'Change' : 'Set'}
          </Button>
        )}
      </dd>
    </div>
  );
}
