/** Which network, node and token the app uses. */
import { http, createConfig } from 'wagmi';
import { sepolia } from 'wagmi/chains';

/** Circle's test USDC on Sepolia. It isn't real money: faucet.circle.com gives it away. */
export const USDC = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';

export const config = createConfig({
  chains: [sepolia],
  transports: { [sepolia.id]: http('https://ethereum-sepolia-rpc.publicnode.com') },
});
export const CHAIN_ID = sepolia.id;

export const explorer = (kind: 'address' | 'tx', id: string) => `https://sepolia.etherscan.io/${kind}/${id}`;

declare module 'wagmi' {
  interface Register {
    config: typeof config;
  }
}
