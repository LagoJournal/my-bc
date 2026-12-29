/** What this browser remembers: the allowance in the link, the ones opened before, and the suppliers' names. */
import { useCallback, useSyncExternalStore } from 'react';
import type { Address } from 'viem';
import { readAddress } from './amounts.ts';

const subscribe = (changed: () => void) => {
  addEventListener('popstate', changed);
  addEventListener('storage', changed);
  return () => {
    removeEventListener('popstate', changed);
    removeEventListener('storage', changed);
  };
};
const tellThePage = () => dispatchEvent(new PopStateEvent('popstate'));

/** The allowance is in the address bar, so a link opens the same one for anybody. */
export function useOpenAllowance() {
  const search = useSyncExternalStore(subscribe, () => location.search);
  const open = useCallback((address?: Address) => {
    history.pushState(null, '', address ? `?allowance=${address}` : location.pathname);
    scrollTo(0, 0);
    tellThePage();
  }, []);
  return [readAddress(new URLSearchParams(search).get('allowance') ?? ''), open] as const;
}

/** A list kept in this browser. Without storage (private windows) it is empty and nothing is kept. */
function useStored<T>(key: string) {
  const text = useSyncExternalStore(subscribe, () => {
    try {
      return localStorage.getItem(key) ?? '[]';
    } catch {
      return '[]';
    }
  });
  const save = (list: T[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      return;
    }
    tellThePage();
  };
  return [JSON.parse(text) as T[], save] as const;
}

export interface Supplier {
  name: string;
  address: Address;
}
export const useSupplierNames = (allowance: Address) => useStored<Supplier>(`suppliers:${allowance}`);
export const useMyAllowances = () => useStored<Address>('allowances');
