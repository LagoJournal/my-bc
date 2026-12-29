import { Button, Menu, type ButtonProps } from '@agustin/aqus';
import { useConnect, useConnection, useConnectors, useDisconnect } from 'wagmi';
import { shortAddress } from '../amounts.ts';

const wallet = <i className="ph ph-wallet" aria-hidden="true" />;

/** Connects a wallet. With several installed, it asks which one. In the top bar it's `short`, to fit a phone. */
export function Wallet({ variant, size, short }: Pick<ButtonProps, 'variant' | 'size'> & { short?: boolean }) {
  const { address } = useConnection();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const connectors = useConnectors();

  if (address)
    return (
      <Menu
        trigger={<Button variant="ghost" icon={wallet}>{shortAddress(address)}</Button>}
        items={[
          { label: 'Copy address', icon: <i className="ph ph-copy" aria-hidden="true" />, onClick: () => navigator.clipboard.writeText(address) },
          { label: 'Disconnect wallet', icon: <i className="ph ph-sign-out" aria-hidden="true" />, onClick: () => disconnect.mutate() },
        ]}
      />
    );

  if (connectors.length === 0)
    return short ? null : (
      <Button variant={variant} size={size} icon={wallet} onClick={() => window.open('https://metamask.io/download', '_blank', 'noopener')}>
        Install MetaMask
      </Button>
    );

  const button = (onClick?: () => void) => (
    <Button variant={variant} size={size} icon={wallet} disabled={connect.isPending} onClick={onClick}>
      {connect.isPending ? 'Connecting…' : short ? 'Connect' : 'Connect wallet'}
    </Button>
  );
  if (connectors.length === 1) return button(() => connect.mutate({ connector: connectors[0] }));
  return (
    <Menu
      trigger={button()}
      items={connectors.map((connector) => ({ label: connector.name, onClick: () => connect.mutate({ connector }) }))}
    />
  );
}
