/** Reads the jar's tips from the chain. Reading needs no wallet and no key. */
import { ask, FIRST_BLOCK, JAR } from './chain';

/** keccak256('Tipped(address,uint256,string)'): the name every tip event carries on the chain. */
const TIPPED = '0x4f629a5f1c8e7fc616770a8d34896b447f3457037c40a23347478746309d73c2';

export interface Tip {
  id: string;
  eth: string;
  message: string;
  date?: Date;
}

export interface Log {
  address: string;
  topics: string[];
  data: string;
  transactionHash: string;
  logIndex: string;
  /** Seconds, in hex. */
  blockTimestamp?: string;
}

const ETHER = 10n ** 18n;
function inEther(wei: bigint) {
  const rest = (wei % ETHER).toString().padStart(18, '0').replace(/0+$/, '');
  return `${wei / ETHER}${rest && `.${rest}`}`;
}

/** Event data is a row of 32 byte words: the amount, where the text starts, its length, then the text. */
export function decode(log: Log): Tip {
  const bytes = Uint8Array.from(log.data.slice(2).match(/../g) ?? [], (pair) => parseInt(pair, 16));
  const word = (at: number) => BigInt(`0x${log.data.slice(2 + at * 2, 66 + at * 2)}`);
  const start = Number(word(32));
  const text = new TextDecoder().decode(bytes.subarray(start + 32, start + 32 + Number(word(start))));
  const seconds = Number(log.blockTimestamp ?? 0);
  return {
    id: `${log.transactionHash}-${Number(log.logIndex)}`,
    eth: inEther(word(0)),
    // Anyone can write here: drop characters that are invisible or that reorder the text around them.
    message: text.replace(/[\p{Cc}\p{Bidi_Control}]+/gu, ' ').trim().slice(0, 140),
    ...(seconds && { date: new Date(seconds * 1000) }),
  };
}

const hex = (block: number) => `0x${block.toString(16)}`;
const tipsFrom = async (block: number) =>
  (await ask<Log[]>('eth_getLogs', [{ address: JAR, topics: [TIPPED], fromBlock: hex(block), toBlock: 'latest' }])).map(decode);

/**
 * The free node answers for 50,000 blocks at most, about a week. Only some of its machines keep more than the last
 * 10,000, so a long read may need another try. Older tips are still on the chain, but need another source.
 */
const MOST_BLOCKS = 49_000;
const SAFE_BLOCKS = 9_000;
let read = 0;

/** The first call gives every tip the node still has, oldest first. The next ones only look at the latest blocks. */
export async function readTips(): Promise<Tip[]> {
  const latest = Number(await ask<string>('eth_blockNumber', []));
  let tips: Tip[];
  if (read) {
    tips = await tipsFrom(Math.max(read - 5, latest - SAFE_BLOCKS)); // a few blocks twice, as the newest can change
  } else {
    const all = () => tipsFrom(Math.max(FIRST_BLOCK, latest - MOST_BLOCKS));
    tips = await all().catch(all).catch(all).catch(() => tipsFrom(Math.max(FIRST_BLOCK, latest - SAFE_BLOCKS)));
  }
  read = latest;
  return tips;
}

/** The tip inside a confirmed transaction, so its sticker doesn't have to wait for the next look at the chain. */
export function tipIn(logs: Log[]): Tip | undefined {
  const log = logs.find(({ address, topics }) => address.toLowerCase() === JAR.toLowerCase() && topics[0] === TIPPED);
  return log && { date: new Date(), ...decode(log) };
}
