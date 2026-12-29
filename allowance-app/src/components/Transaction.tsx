import { Alert } from '@agustin/aqus';
import type { Hash } from 'viem';
import { explorer } from '../chain.ts';

/** Where a transaction is, or why it stopped. */
export function Transaction({ step, hash, error }: { step: 'idle' | 'wallet' | 'block'; hash?: Hash; error?: string }) {
  const link = hash && (
    <a href={explorer('tx', hash)} target="_blank" rel="noopener">
      See it on Etherscan
    </a>
  );
  if (step === 'block')
    return (
      <Alert title="Waiting for a block">
        This takes about 15 seconds. {link}
      </Alert>
    );
  if (!error) return null;
  return (
    <Alert tone="danger" title="That didn't happen">
      {error} {link}
    </Alert>
  );
}
