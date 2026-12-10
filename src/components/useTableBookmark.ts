import { useCallback, useSyncExternalStore } from 'react';

// Reading positions belong to this window, independently of campaign synchronization.
const positions = new Map<string, string>();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useTableBookmark<T extends string | null>(key: string, initial: T): [T, (value: T) => void] {
  const current = useSyncExternalStore(subscribe, () => (positions.get(key) ?? initial) as T);
  return [current, value => {
    if (value === null || value === initial) positions.delete(key);
    else positions.set(key, value);
    listeners.forEach(notify => notify());
  }];
}

const scrollPositions = new Map<string, number>();
export function useReadingScroll(key: string) {
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (node) node.scrollTop = scrollPositions.get(key) || 0;
  }, [key]);
  return { ref, onScroll: (event: React.UIEvent<HTMLDivElement>) => {
    scrollPositions.set(key, event.currentTarget.scrollTop);
  } };
}
