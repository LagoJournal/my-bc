import { Button, Card, Input, Skeleton, Stack, Switch } from '@agustin/aqus';
import { useState } from 'react';
import type { Address } from 'viem';
import { useConfig } from 'wagmi';
import { writeContract } from 'wagmi/actions';
import { readAddress, shortAddress, showUsdc } from '../amounts.ts';
import { useSupplierNames, type Supplier } from '../browser.ts';
import { CHAIN_ID } from '../chain.ts';
import { abi } from '../contract/AgentAllowance.ts';
import { useSuppliers } from '../useAllowance.ts';
import { useTransaction } from '../useTransaction.ts';
import { Ask } from './Ask.tsx';
import { Transaction } from './Transaction.tsx';

interface Props {
  address: Address;
  isOwner: boolean;
  onDone: (message: string) => void;
}

/** Who can be paid. The contract knows addresses and can't list them, so the list and the names live in this browser. */
export function Suppliers({ address, isOwner, onDone }: Props) {
  const config = useConfig();
  const [suppliers, setSuppliers] = useSupplierNames(address);
  const states = useSuppliers(address, suppliers.map((supplier) => supplier.address));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const transaction = useTransaction();

  const approve = (supplier: Address, isApproved: boolean) =>
    writeContract(config, { address, abi, chainId: CHAIN_ID, functionName: 'setSupplier', args: [supplier, isApproved] });

  async function toggle(supplier: Supplier, isApproved: boolean) {
    const receipt = await transaction.run(() => approve(supplier.address, isApproved));
    if (receipt) onDone(`${supplier.name} ${isApproved ? 'can be paid' : 'can’t be paid anymore'}`);
  }

  return (
    <Card>
      <Stack gap={4}>
        <Stack direction="row" justify="space-between" align="center" wrap gap={2}>
          <h2>Suppliers</h2>
          {isOwner && (
            <Button variant="secondary" icon={<i className="ph ph-plus" aria-hidden="true" />} onClick={() => setAdding(true)}>
              Add supplier
            </Button>
          )}
        </Stack>
        {suppliers.length === 0 ? (
          <p className="muted">
            {isOwner
              ? 'Nobody can be paid yet. Add the first supplier your agent may pay.'
              : 'Supplier names stay in the browser that added them, so there are none to show here.'}
          </p>
        ) : (
          <ul className="rows">
            {suppliers.map((supplier, i) => (
              <li className="row" key={supplier.address}>
                <div className="who">
                  {supplier.name}
                  <span className="muted mono">{shortAddress(supplier.address)}</span>
                </div>
                {states[i] ? (
                  <div className="state">
                    <span className="value">
                      {showUsdc(states[i].owed)} <span className="muted">owed</span>
                    </span>
                    <label className="switch">
                      <span className="muted">{states[i].approved ? 'Approved' : 'Blocked'}</span>
                      <Switch
                        aria-label={`${supplier.name} can be paid`}
                        checked={states[i].approved}
                        disabled={!isOwner || transaction.step !== 'idle'}
                        onChange={(next) => toggle(supplier, next)}
                      />
                    </label>
                  </div>
                ) : (
                  <Skeleton width={120} height={20} />
                )}
              </li>
            ))}
          </ul>
        )}
        {transaction.step === 'wallet' && <p className="muted">Confirm in your wallet…</p>}
        <Transaction {...transaction} />
      </Stack>
      {adding && (
        <Ask
          title="Add a supplier"
          before={<Input label="Name" placeholder="Paper shop" autoFocus value={name} onChange={(event) => setName(event.target.value)} />}
          label="Address"
          hint="Payments always go here. Check it with the supplier first."
          placeholder="0x…"
          action="Approve supplier"
          read={(typed) => {
            const supplier = readAddress(typed);
            if (!supplier) return 'That isn’t an address. It starts with 0x and has 42 characters.';
            if (suppliers.some((known) => known.address === supplier)) return 'That address is already on the list.';
            return { value: supplier };
          }}
          send={(supplier) => approve(supplier, true)}
          onDone={(supplier) => {
            const shown = name.trim() || shortAddress(supplier);
            setSuppliers([...suppliers, { name: shown, address: supplier }]);
            setName('');
            onDone(`${shown} can be paid`);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </Card>
  );
}
