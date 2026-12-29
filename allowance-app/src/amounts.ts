/** USDC amounts and addresses, between what people type and what the contract stores. */
import { formatUnits, getAddress, isAddress, parseUnits } from 'viem';

const DECIMALS = 6; // USDC counts in millionths: 1 USDC is 1000000

export const showUsdc = (raw: bigint) => {
  const [whole, part = ''] = formatUnits(raw, DECIMALS).split('.');
  return `${BigInt(whole).toLocaleString('en-US')}.${part.padEnd(2, '0')}`;
};

/**
 * "1,250.50" to 1250500000. Undefined if it isn't an amount USDC can hold, or if it can be read two ways:
 * "1,500" is fifteen hundred for some people and one and a half for others.
 */
export function readUsdc(typed: string): bigint | undefined {
  let text = typed.trim();
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(text)) text = text.replaceAll(',', '');
  if (/,\d{3}$/.test(text)) return undefined;
  text = text.replace(',', '.');
  if (!/^(\d+\.?\d{0,6}|\.\d{1,6})$/.test(text)) return undefined;
  return parseUnits(text, DECIMALS);
}

export function readAddress(typed: string) {
  const text = typed.trim();
  return isAddress(text, { strict: false }) ? getAddress(text.toLowerCase()) : undefined;
}
export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
