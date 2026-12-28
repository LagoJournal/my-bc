/** Sends a tip through the visitor's own wallet. This page never sees a key: it asks, and the wallet asks the visitor. */
import { ask, CHAIN, JAR } from './chain';

interface Wallet {
  request<T>(call: { method: string; params?: unknown[] }): Promise<T>;
}

/** Wallets announce themselves, so two of them don't fight over the same place on the page. */
const wallets = new Map<string, Wallet>();
export function findWallets() {
  addEventListener('eip6963:announceProvider', (event) => {
    const { info, provider } = (event as CustomEvent<{ info: { rdns: string }; provider: Wallet }>).detail;
    wallets.set(info.rdns, provider);
  });
  dispatchEvent(new Event('eip6963:requestProvider'));
}
const wallet = () =>
  wallets.get('io.metamask') ?? [...wallets.values()][0] ?? (window as { ethereum?: Wallet }).ethereum;
export const hasWallet = () => wallet() !== undefined;

const ETHER_DECIMALS = 18;
/** "0.01" to wei. It never goes through a decimal number, which would lose digits. */
export function toWei(eth: string): bigint | undefined {
  const [, whole, part = ''] = /^(\d*)(?:[.,](\d*))?$/.exec(eth.trim()) ?? [];
  if (whole === undefined || part.length > ETHER_DECIMALS || !(whole + part)) return undefined;
  return BigInt(whole + part.padEnd(ETHER_DECIMALS, '0'));
}

/** The first 4 bytes of keccak256('tip(string)'): how the contract knows which function to run. */
const TIP = '0xcb56393c';
/** The call itself: the function, then where the text starts, its length, and the text in 32 byte words. */
export function encodeTip(message: string) {
  const bytes = new TextEncoder().encode(message);
  const word = (n: number) => n.toString(16).padStart(64, '0');
  const text = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return TIP + word(32) + word(bytes.length) + text.padEnd(Math.ceil(bytes.length / 32) * 64, '0');
}

const code = (error: unknown) => (error as { code?: number } | null)?.code;
export const wasCancelled = (error: unknown) => code(error) === 4001;

export class WrongNetwork extends Error {}

async function useChain(from: Wallet) {
  try {
    await from.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN.id }] });
  } catch (error) {
    if (code(error) !== 4902) throw error; // 4902: the wallet doesn't know this network yet
    await from.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: CHAIN.id,
          chainName: CHAIN.name,
          rpcUrls: [CHAIN.node],
          blockExplorerUrls: [CHAIN.explorer],
          nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: ETHER_DECIMALS },
        },
      ],
    });
  }
  // The same address can exist on the main network, with real money. Never go on without being sure.
  const now = await from.request<string>({ method: 'eth_chainId' });
  if (Number(now) !== Number(CHAIN.id)) throw new WrongNetwork(`The wallet stayed on network ${Number(now)}`);
}

/** Asks for the visitor's address, the right network and their signature, in that order. Gives back the transaction. */
export async function sendTip(wei: bigint, message: string): Promise<string> {
  const from = wallet();
  if (!from) throw new Error('No wallet found');
  const [account] = await from.request<string[]>({ method: 'eth_requestAccounts' });
  await useChain(from);
  return from.request<string>({
    method: 'eth_sendTransaction',
    params: [{ from: account, to: JAR, value: `0x${wei.toString(16)}`, data: encodeTip(message), chainId: CHAIN.id }],
  });
}

export interface Receipt<Log> {
  status: string;
  logs: Log[];
}
/** Waits until the transaction is in a block. Undefined if that takes more than about three minutes. */
export async function confirmed<Log>(transaction: string): Promise<Receipt<Log> | undefined> {
  for (let tries = 0; tries < 60; tries++) {
    await new Promise((done) => setTimeout(done, 3000));
    const receipt = await ask<Receipt<Log> | null>('eth_getTransactionReceipt', [transaction]).catch(() => null);
    if (receipt) return receipt;
  }
  return undefined;
}
