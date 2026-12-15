import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishCampaignSnapshot } from '../src/services/campaignTransport';
import {
  cancelPendingDialogs,
  openAlertDialog,
  openConfirmDialog,
  openTextPrompt,
  subscribeDialogs,
  type DialogRequest,
} from '../src/services/dialogs';
import { openEntitySheet, subscribeEntitySheet } from '../src/services/entityWindows';
import {
  mergeSavedHeroLists,
  readLocalHeroVault,
  writeLocalHeroVault,
} from '../src/services/heroVaultStorage';
import type { SavedHeroEntry } from '../src/shared/types';
import { campaignFixture } from './fixtures';

test('campaign transport acknowledges only the vitality snapshot seen before an edit',()=>{
  const campaign=campaignFixture();
  const emitted:unknown[][]=[];
  const socket={connected:true,emit:(...args:unknown[])=>{emitted.push(args)}};
  publishCampaignSnapshot({...campaign,vitalityRevision:8},socket as Parameters<typeof publishCampaignSnapshot>[1],'',fetch,{...campaign,vitalityRevision:7});
  publishCampaignSnapshot(campaign,socket as Parameters<typeof publishCampaignSnapshot>[1],'',fetch,campaign);
  assert.deepEqual(emitted.map(args=>(args[2] as {vitalityRevision:number}).vitalityRevision),[7,0]);
});

test('campaign transport prefers the socket and falls back to the same HTTP payload', async () => {
  const campaign = campaignFixture();
  const emitted: unknown[][] = [];
  const socket = { connected: true, emit: (...args: unknown[]) => { emitted.push(args); } };
  const requests: { url: unknown; body: unknown }[] = [];
  const request = (async (url, options) => {
    requests.push({ url, body: options?.body });
    return new Response('{}');
  }) as typeof fetch;
  publishCampaignSnapshot(campaign, socket as Parameters<typeof publishCampaignSnapshot>[1], '', request);
  assert.deepEqual(emitted, [['campaign:patch', campaign]]);
  assert.equal(requests.length, 0);
  socket.connected = false;
  publishCampaignSnapshot(campaign, socket as Parameters<typeof publishCampaignSnapshot>[1], 'http://gm:3001', request);
  assert.equal(requests.length, 0);
  publishCampaignSnapshot(campaign, null, 'http://gm:3001', request);
  assert.equal(requests[0].url, 'http://gm:3001/api/campaign/update');
  assert.deepEqual(JSON.parse(requests[0].body as string), campaign);
  publishCampaignSnapshot(campaign, null, '', async () => { throw Error('offline'); });
  await new Promise((resolve) => setTimeout(resolve, 0));
});

test('dialog commands preserve prompt values and confirmation cancellation without importing UI', async () => {
  let active: DialogRequest | null = null;
  const unsubscribe = subscribeDialogs((request) => { active = request; });
  try {
    const prompt = openTextPrompt('Hero name', 'Ragnar');
    assert.equal(active!.defaultValue, 'Ragnar');
    active!.resolve('Aria');
    assert.equal(await prompt, 'Aria');
    const confirm = openConfirmDialog('Delete?', 'Confirm', { confirmLabel: 'Delete' });
    assert.equal(active!.confirmLabel, 'Delete');
    active!.resolve(false);
    assert.equal(await confirm, false);
    const alert = openAlertDialog('Saved');
    active!.resolve(null);
    await alert;
  } finally { unsubscribe(); }
  assert.equal(await openTextPrompt('No host', 'Original'), 'Original');
});

test('overlapping dialogs keep order and never confirm an old session', async () => {
  const shown: Array<DialogRequest | null> = [];
  const unsubscribe = subscribeDialogs(request => shown.push(request));
  try {
    const prompt = openTextPrompt('Ficha');
    const alert = openAlertDialog('Aviso');
    const confirm = openConfirmDialog('Gastar mana?');
    assert.equal(shown.length, 1);
    shown[0]!.resolve('Nikita');
    shown[0]!.resolve('Azar');
    assert.equal(await prompt, 'Nikita');
    assert.equal(shown[1]?.mode, 'alert');
    shown[1]!.resolve(true);
    await alert;
    assert.equal(shown[2]?.mode, 'confirm');
    const other = openTextPrompt('Outra mesa');
    cancelPendingDialogs();
    assert.equal(await confirm, false);
    assert.equal(await other, null);
    assert.equal(shown[3], null);
    const last = openConfirmDialog('Transferir?');
    unsubscribe();
    assert.equal(await last, false);
    assert.equal(await openConfirmDialog('Sem janela'), false);
  } finally { unsubscribe(); }
});

test('removing an old modal host does not detach a newer subscriber', () => {
  const old = subscribeEntitySheet(() => { throw Error('Stale host'); });
  let opened = '';
  const current = subscribeEntitySheet((target) => { opened = target?.id || ''; });
  old();
  openEntitySheet({ kind: 'monster', id: 'dragon' });
  assert.equal(opened, 'dragon');
  current();
  openEntitySheet({ kind: 'npc', id: 'closed' });
  assert.equal(opened, 'dragon');
});

test('hero vault merges duplicates using the newest save and tolerates corrupt or full storage', () => {
  const hero = campaignFixture().characters[0];
  const entry = (id: string, updatedAt: string): SavedHeroEntry => ({ id, character: hero, updatedAt } as SavedHeroEntry);
  const old = entry('hero', '2025-01-01T00:00:00Z');
  const recent = entry('hero', '2025-02-01T00:00:00Z');
  assert.equal(mergeSavedHeroLists([old], [recent])[0], recent);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => '{invalid json',
    setItem: () => { throw Error('QuotaExceededError'); },
  } });
  try {
    assert.deepEqual(readLocalHeroVault(), []);
    assert.doesNotThrow(() => writeLocalHeroVault([recent]));
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
