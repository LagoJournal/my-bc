/** Reads the jar's tips from the chain. Reading needs no wallet and no key. */

/** The test jar, on Ethereum's test network Sepolia. */
const JAR = '0xcA9d558198c4C5D638B8EF572E6A2f108a5617Ba';
const FIRST_BLOCK = 12431700; // just before its first tip
/** keccak256('Tipped(address,uint256,string)'): the name every tip event carries on the chain. */
const TIPPED = '0x4f629a5f1c8e7fc616770a8d34896b447f3457037c40a23347478746309d73c2';
const NODE = 'https://ethereum-sepolia-rpc.publicnode.com';

export interface Tip {
  id: string;
  eth: string;
  message: string;
  date?: Date;
}

interface Log {
  topics: (string | null)[];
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
function decode(log: Log): Tip {
  const bytes = Uint8Array.from(log.data.slice(2).match(/../g) ?? [], (pair) => parseInt(pair, 16));
  const word = (at: number) => BigInt(`0x${log.data.slice(2 + at * 2, 66 + at * 2)}`);
  const start = Number(word(32));
  const text = new TextDecoder().decode(bytes.subarray(start + 32, start + 32 + Number(word(start))));
  const seconds = Number(log.blockTimestamp ?? 0);
  return {
    id: `${log.transactionHash}-${log.logIndex}`,
    eth: inEther(word(0)),
    // Anyone can write here: drop characters that are invisible or that reorder the text around them.
    message: text.replace(/[\p{Cc}\p{Bidi_Control}]+/gu, ' ').trim().slice(0, 140),
    date: seconds ? new Date(seconds * 1000) : undefined,
  };
}

async function ask<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(NODE, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`The node answered ${response.status}`);
  const { result, error } = await response.json();
  if (error) throw new Error(`The node refused ${method}: ${error.message}`);
  return result;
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
