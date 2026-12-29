import { Container, NavBar } from '@agustin/aqus';
import { useConnection } from 'wagmi';
import { useOpenAllowance } from './browser.ts';
import { Allowance } from './components/Allowance.tsx';
import { Start } from './components/Start.tsx';
import { Wallet } from './components/Wallet.tsx';

export function App() {
  const [allowance, open] = useOpenAllowance();
  const { isConnected } = useConnection();

  return (
    <>
      <NavBar
        brandProps={{ text: 'Allowanc', glyph: 'e' }}
        onBrandClick={() => open()}
        // The start screen has its own connect button.
        action={(allowance || isConnected) && <Wallet variant="secondary" short />}
      />
      <Container as="main" className="page">
        {allowance ? <Allowance key={allowance} address={allowance} /> : <Start onOpen={open} />}
      </Container>
    </>
  );
}
