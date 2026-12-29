import { Button, Card, HeroSection, Input, Stack } from '@agustin/aqus';
import { useState } from 'react';
import type { Address } from 'viem';
import { useConfig, useConnection } from 'wagmi';
import { deployContract } from 'wagmi/actions';
import { readAddress, shortAddress } from '../amounts.ts';
import { useMyAllowances } from '../browser.ts';
import { CHAIN_ID, USDC } from '../chain.ts';
import { abi, bytecode } from '../contract/AgentAllowance.ts';
import { useTransaction } from '../useTransaction.ts';
import { Transaction } from './Transaction.tsx';
import { Wallet } from './Wallet.tsx';

const label = { idle: 'Create allowance', wallet: 'Confirm in your wallet…', block: 'Creating…' };

export function Start({ onOpen }: { onOpen: (address: Address) => void }) {
  const { isConnected } = useConnection();
  const config = useConfig();
  const transaction = useTransaction();
  const [mine, setMine] = useMyAllowances();

  /** Everybody gets their own contract, because the wallet that creates it is its owner for good. */
  async function create() {
    const receipt = await transaction.run(() =>
      deployContract(config, { abi, bytecode, args: [USDC], chainId: CHAIN_ID }),
    );
    if (!receipt?.contractAddress) return;
    const address = readAddress(receipt.contractAddress)!;
    setMine([address, ...mine]);
    onOpen(address);
  }

  return (
    <Stack gap={5}>
      <HeroSection
        className="hero"
        headline="Give your AI agent an allowance"
        sub="It pays your suppliers in test USDC. A contract holds the limits, so even a tricked agent can't go past them."
        cta={
          isConnected ? (
            <Button size="lg" onClick={create} disabled={transaction.step !== 'idle'}>
              {label[transaction.step]}
            </Button>
          ) : (
            <Wallet variant="primary" size="lg" />
          )
        }
      >
        <div className="note">
          {transaction.step === 'idle' && !transaction.error ? (
            <p>Runs on Sepolia, a test network. No real money.</p>
          ) : (
            <Transaction {...transaction} />
          )}
        </div>
      </HeroSection>
      <OpenAllowance mine={mine} onOpen={onOpen} />
    </Stack>
  );
}

function OpenAllowance({ mine, onOpen }: { mine: Address[]; onOpen: (address: Address) => void }) {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();

  return (
    <Card>
      <Stack gap={4}>
        <h2>Open an allowance</h2>
        <form
          className="line"
          onSubmit={(event) => {
            event.preventDefault();
            const address = readAddress(typed);
            if (address) onOpen(address);
            else setError('That isn’t an address. It starts with 0x and has 42 characters.');
          }}
        >
          <Input
            label="Contract address"
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            error={error}
            onChange={(event) => {
              setTyped(event.target.value);
              setError(undefined);
            }}
          />
          <Button type="submit" variant="secondary">
            Open allowance
          </Button>
        </form>
        {mine.length > 0 && (
          <Stack direction="row" wrap gap={2} align="center">
            <span className="muted">Created in this browser</span>
            {mine.map((address) => (
              <Button key={address} variant="ghost" onClick={() => onOpen(address)}>
                {shortAddress(address)}
              </Button>
            ))}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}
