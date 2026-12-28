/** Which network and contract the jar uses, and how to ask a node about them. */

/** Ethereum's test network. Its ETH is not real money. */
export const CHAIN = {
  id: '0xaa36a7', // 11155111
  name: 'Sepolia',
  node: 'https://ethereum-sepolia-rpc.publicnode.com',
  explorer: 'https://sepolia.etherscan.io',
};
export const JAR = '0xcA9d558198c4C5D638B8EF572E6A2f108a5617Ba';
export const FIRST_BLOCK = 12431700; // just before the jar's first tip

export async function ask<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(CHAIN.node, {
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
