/** A snapshot store whose selections notify only when a requested field changes. */
export function createKeyedStore<State extends object>(initialState: State) {
  let state = initialState;
  const listeners = new Set<() => void>();

  const getSnapshot = () => state;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  const publish = (next: State) => {
    if (Object.is(state, next)) return;
    state = next;
    for (const listener of listeners) listener();
  };

  function select<Key extends keyof State>(keys: readonly Key[]) {
    let snapshot: Pick<State, Key>;

    const getSelectedSnapshot = () => {
      if (!snapshot || keys.some((key) => !Object.is(snapshot[key], state[key]))) {
        snapshot = Object.fromEntries(keys.map((key) => [key, state[key]])) as Pick<State, Key>;
      }
      return snapshot;
    };

    return {
      getSnapshot: getSelectedSnapshot,
      subscribe(listener: () => void) {
        let previous = getSelectedSnapshot();
        return subscribe(() => {
          const next = getSelectedSnapshot();
          if (Object.is(previous, next)) return;
          previous = next;
          listener();
        });
      },
    };
  }

  return { getSnapshot, subscribe, publish, select };
}
