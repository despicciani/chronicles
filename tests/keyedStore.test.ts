import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createKeyedStore } from '../src/state/keyedStore';

test('unrelated VFX updates do not notify a session-only subscriber', () => {
  const store = createKeyedStore({ role: 'player', pings: [] as number[] });
  const session = store.select(['role']);
  const initial = session.getSnapshot();
  let notifications = 0;
  const unsubscribe = session.subscribe(() => notifications++);
  store.publish({ role: 'player', pings: [1] });
  assert.equal(notifications, 0);
  assert.equal(session.getSnapshot(), initial);
  store.publish({ role: 'gm', pings: [1] });
  assert.equal(notifications, 1);
  assert.deepEqual(session.getSnapshot(), { role: 'gm' });
  unsubscribe();
  store.publish({ role: 'player', pings: [] });
  assert.equal(notifications, 1);
});

test('selections see changes made before subscribing and do not expose other fields', () => {
  const action = () => {};
  const store = createKeyedStore({ hp: 10, action, secret: 'gm notes' });
  const selection = store.select(['hp', 'action']);
  selection.getSnapshot();
  store.publish({ hp: 8, action, secret: 'changed' });
  assert.deepEqual(selection.getSnapshot(), { hp: 8, action });
  const current = selection.getSnapshot();
  store.publish({ hp: 8, action, secret: 'changed again' });
  assert.equal(selection.getSnapshot(), current);
});

test('replacing an action notifies its consumers without waiting for a state change', () => {
  const store = createKeyedStore({ action: (): number => 1, hp: 10 });
  const actions = store.select(['action']);
  let notifications = 0;
  actions.subscribe(() => notifications++);
  const next = { action: () => 2, hp: 10 };
  store.publish(next);
  store.publish(next);
  assert.equal(notifications, 1);
  assert.equal(actions.getSnapshot().action(), 2);
});
