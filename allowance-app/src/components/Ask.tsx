import { Button, Dialog, Input, Stack } from '@agustin/aqus';
import { useState, type ReactNode } from 'react';
import type { Hash } from 'viem';
import { useTransaction } from '../useTransaction.ts';
import { Transaction } from './Transaction.tsx';

interface Props<T> {
  title: string;
  /** Another field, above the one that is sent. */
  before?: ReactNode;
  label: string;
  hint: string;
  placeholder: string;
  inputMode?: 'decimal';
  action: string;
  /** The value, or what's wrong with it. */
  read: (typed: string) => { value: T } | string;
  send: (value: T) => Promise<Hash>;
  onDone: (value: T) => void;
  onClose: () => void;
}

/** Asks for one value, sends it to the contract, and closes when it's in a block. */
export function Ask<T>({ title, before, action, read, send, onDone, onClose, ...field }: Props<T>) {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string>();
  const transaction = useTransaction();
  const busy = transaction.step !== 'idle';

  async function submit() {
    const answer = read(typed);
    if (typeof answer === 'string') return setProblem(answer);
    const receipt = await transaction.run(() => send(answer.value));
    if (!receipt) return;
    onDone(answer.value);
    onClose();
  }

  return (
    <Dialog
      open
      title={title}
      onClose={busy ? undefined : onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="ask" disabled={busy}>
            {{ idle: action, wallet: 'Confirm in wallet…', block: 'Saving…' }[transaction.step]}
          </Button>
        </>
      }
    >
      <form
        id="ask"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap={4}>
          {before}
          <Input
            {...field}
            autoFocus={!before}
            autoComplete="off"
            spellCheck={false}
            readOnly={busy}
            value={typed}
            error={problem}
            onChange={(event) => {
              setTyped(event.target.value);
              setProblem(undefined);
            }}
          />
          <Transaction {...transaction} />
        </Stack>
      </form>
    </Dialog>
  );
}
