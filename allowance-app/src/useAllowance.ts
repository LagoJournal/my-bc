/** Reads one allowance contract, and keeps reading it so other people's changes show up. */
import { erc20Abi, type Address } from 'viem';
import { useReadContracts } from 'wagmi';
import { CHAIN_ID, USDC } from './chain.ts';
import { abi } from './contract/AgentAllowance.ts';
import type { Rules } from './rules.ts';

const REFRESH = 12_000; // about one block

export function useAllowance(address: Address) {
  const contract = { address, abi, chainId: CHAIN_ID } as const;
  const { data, error, refetch } = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...contract, functionName: 'usdc' },
      { ...contract, functionName: 'owner' },
      { ...contract, functionName: 'agent' },
      { ...contract, functionName: 'budget' },
      { ...contract, functionName: 'spent' },
      { ...contract, functionName: 'ts_lastTx' },
      { ...contract, functionName: 'thrl_pay' },
      { ...contract, functionName: 'thrl_register' },
      { address: USDC, abi: erc20Abi, chainId: CHAIN_ID, functionName: 'balanceOf', args: [address] },
    ],
    query: { refetchInterval: REFRESH },
  });
  if (!data) return { error, refetch };

  const [usdc, owner, agent, budget, spent, lastDay, payLimit, registerLimit, balance] = data;
  if (usdc !== USDC) return { error: new Error('This contract pays in another token'), refetch };
  const rules: Rules = { owner, agent, budget, spent, lastDay, payLimit, registerLimit, balance };
  return { rules, error, refetch };
}

/** For each supplier: may it be paid, and how much is it owed? */
export function useSuppliers(address: Address, suppliers: readonly Address[]) {
  const contract = { address, abi, chainId: CHAIN_ID } as const;
  const { data } = useReadContracts({
    allowFailure: false,
    contracts: suppliers.flatMap((supplier) => [
      { ...contract, functionName: 'whitelist', args: [supplier] } as const,
      { ...contract, functionName: 'apLedger', args: [supplier] } as const,
    ]),
    query: { enabled: suppliers.length > 0, refetchInterval: REFRESH },
  });
  return suppliers.map((_, i) =>
    data?.[i * 2 + 1] === undefined ? undefined : { approved: data[i * 2] as boolean, owed: data[i * 2 + 1] as bigint },
  );
}
