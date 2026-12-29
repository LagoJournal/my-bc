import { Alert, Button, Card, EmptyState, PageHeader, Progress, Skeleton, Stack, StatCard, Toast } from '@agustin/aqus';
import { useEffect, useState } from 'react';
import { isAddressEqual, type Address } from 'viem';
import { useConnection } from 'wagmi';
import { shortAddress, showUsdc } from '../amounts.ts';
import { explorer } from '../chain.ts';
import { leftToday, missing, spentToday, type Rules } from '../rules.ts';
import { useAllowance } from '../useAllowance.ts';
import { RulesCard } from './RulesCard.tsx';
import { Suppliers } from './Suppliers.tsx';

export function Allowance({ address }: { address: Address }) {
  const { rules, error, refetch } = useAllowance(address);
  const { address: me } = useConnection();
  const [done, setDone] = useState<string>();

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(undefined), 5000);
    return () => clearTimeout(timer);
  }, [done]);

  if (!rules && error)
    return (
      <EmptyState
        icon={<i className="ph ph-magnifying-glass" aria-hidden="true" />}
        title="No allowance found"
        description={`Nothing answered as an allowance at ${shortAddress(address)} on Sepolia. Check the address and your connection.`}
        action={
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        }
      />
    );
  if (!rules) return <Loading />;

  const isOwner = me !== undefined && isAddressEqual(me, rules.owner);
  return (
    <Stack gap={5}>
      <PageHeader
        title={isOwner ? 'Your allowance' : 'Allowance'}
        subtitle={whoAmI(rules, me)}
        action={
          <a className="mono" href={explorer('address', address)} target="_blank" rel="noopener">
            {shortAddress(address)} <i className="ph ph-arrow-square-out" aria-hidden="true" />
          </a>
        }
      />
      {error && (
        <Alert tone="warning" title="These numbers may be old">
          The network didn’t answer. Trying again every few seconds.
        </Alert>
      )}
      <div className="stats">
        <StatCard label="In the contract" value={`${showUsdc(rules.balance)} USDC`} />
        <StatCard label="Agent can still spend today" value={`${showUsdc(leftToday(rules))} USDC`} />
      </div>
      <Readiness rules={rules} />
      <div className="columns">
        <RulesCard address={address} rules={rules} isOwner={isOwner} onDone={setDone} />
        <Suppliers address={address} isOwner={isOwner} onDone={setDone} />
      </div>
      {done && (
        <div className="toast">
          <Toast tone="success" title={done} onClose={() => setDone(undefined)} />
        </div>
      )}
    </Stack>
  );
}

function whoAmI(rules: Rules, me?: Address) {
  if (me && isAddressEqual(me, rules.owner)) return 'You own it, so only you can change its rules.';
  if (me && isAddressEqual(me, rules.agent)) return 'You are its agent. You can pay, inside these rules.';
  return `Only its owner, ${shortAddress(rules.owner)}, can change the rules.`;
}

/** Today's budget once the agent can work, and what it is waiting for until then. */
function Readiness({ rules }: { rules: Rules }) {
  const waiting = missing(rules);
  if (waiting.length > 0)
    return (
      <Alert title="Not ready to pay yet">
        The contract still needs {new Intl.ListFormat('en').format(waiting)}.
      </Alert>
    );
  const spent = spentToday(rules);
  return (
    <Card>
      <Progress
        height={10}
        label={`${showUsdc(spent)} of ${showUsdc(rules.budget)} USDC spent today`}
        value={Math.min(100, Number((spent * 100n) / rules.budget))}
      />
    </Card>
  );
}

function Loading() {
  return (
    <Stack gap={5} aria-busy="true" aria-label="Loading the allowance…">
      <Skeleton width="60%" height={36} />
      <div className="stats">
        <Skeleton width="100%" height={104} />
        <Skeleton width="100%" height={104} />
      </div>
      <Skeleton width="100%" height={320} />
    </Stack>
  );
}
