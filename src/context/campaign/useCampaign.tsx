import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { createKeyedStore } from '../../state/keyedStore';
import type { CampaignContextValue } from './types';

type CampaignStore = ReturnType<typeof createKeyedStore<CampaignContextValue>>;
const CampaignStoreContext = createContext<CampaignStore | null>(null);

/** Bridges committed campaign bindings to consumers without broadcasting every render. */
export function CampaignBindingsProvider({ value, children }: {
  value: CampaignContextValue;
  children: React.ReactNode;
}) {
  const [store] = useState(() => createKeyedStore(value));
  useLayoutEffect(() => { store.publish(value); }, [store, value]);
  return <CampaignStoreContext.Provider value={store}>{children}</CampaignStoreContext.Provider>;
}

function useCampaignStore() {
  const store = useContext(CampaignStoreContext);
  if (!store) throw new Error('Campaign hooks must be used inside CampaignProvider');
  return store;
}

/** Declare the campaign fields a component needs; unrelated updates keep its snapshot stable. */
export function useCampaignFields<Key extends keyof CampaignContextValue>(...keys: Key[]) {
  const store = useCampaignStore();
  const signature = JSON.stringify(keys);
  const selection = useMemo(() => store.select(keys), [store, signature]);
  return useSyncExternalStore(selection.subscribe, selection.getSnapshot, selection.getSnapshot);
}

/** Compatibility for integrations that need the complete API. Prefer useCampaignFields in UI. */
export function useCampaign() {
  const store = useCampaignStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
