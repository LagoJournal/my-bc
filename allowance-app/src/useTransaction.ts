/** The life of a transaction: the wallet asks, a block takes it, and only then has something changed. */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  UserRejectedRequestError,
  WaitForTransactionReceiptTimeoutError,
  type Hash,
} from 'viem';
import { useConfig } from 'wagmi';
import { getConnection, switchChain, waitForTransactionReceipt } from 'wagmi/actions';
import { CHAIN_ID } from './chain.ts';

export function useTransaction() {
  const config = useConfig();
  const queries = useQueryClient();
  const [step, setStep] = useState<'idle' | 'wallet' | 'block'>('idle');
  const [hash, setHash] = useState<Hash>();
  const [error, setError] = useState<string>();

  /** Gives back the receipt once the transaction is in a block, or undefined if it didn't get there. */
  async function run(send: () => Promise<Hash>) {
    setStep('wallet');
    setHash(undefined);
    setError(undefined);
    try {
      // The same address can exist on the main network, with real money.
      if (getConnection(config).chainId !== CHAIN_ID) await switchChain(config, { chainId: CHAIN_ID });
      const sent = await send();
      setHash(sent);
      setStep('block');
      const receipt = await waitForTransactionReceipt(config, { hash: sent, chainId: CHAIN_ID });
      await queries.invalidateQueries();
      return receipt;
    } catch (problem) {
      setError(explain(problem));
    } finally {
      setStep('idle');
    }
  }

  return { step, hash, error, run };
}

/** What happened, why, and what to do about it. */
export function explain(problem: unknown): string {
  if (!(problem instanceof BaseError)) return `The transaction wasn't sent. ${problem instanceof Error ? problem.message : ''}`;
  const has = <T extends Error>(kind: new (...args: never[]) => T) =>
    problem.walk((cause) => cause instanceof kind) as T | null;

  if (has(UserRejectedRequestError)) return 'You cancelled it in your wallet. Nothing changed.';
  if (has(InsufficientFundsError)) return "Your wallet can't cover the network fee. Get free Sepolia ETH from a faucet and try again.";
  if (has(WaitForTransactionReceiptTimeoutError)) return "It was sent, but it isn't in a block yet. Follow it on Etherscan before you try again.";
  const reverted = has(ContractFunctionRevertedError);
  if (reverted) return `The contract refused it: ${reverted.reason ?? 'no reason given'}. Nothing changed.`;
  return `The transaction didn't go through. ${problem.shortMessage}`;
}
