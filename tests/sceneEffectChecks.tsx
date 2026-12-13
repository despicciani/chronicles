import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import { SceneEffectLayer } from '../src/components/stage/SceneEffectLayer';
import { drawSupportImpact } from '../src/components/stage/drawSupportImpact';
import { showSceneEffect, tokenCenter, type SceneEffect } from '../src/shared/sceneEffects';
import { campaignFixture, tokenFixture } from './fixtures';

export async function checkSceneEffects(check: (value: boolean, label: string) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  const silhouettes = ['heal', 'blessing', 'poison'].map(kind => {
    ctx.clearRect(0, 0, 100, 100);
    ctx.save();
    drawSupportImpact(ctx, kind as 'heal' | 'blessing' | 'poison', 50, 50, 75, 0, .45, false);
    ctx.restore();
    const pixels = ctx.getImageData(0, 0, 100, 100).data;
    return Array.from(pixels.filter((_, i) => i % 4 === 3)).map(v => v > 0 ? '1' : '0').join('');
  });
  check(silhouettes.every(mask => mask.includes('1')) && new Set(silhouettes).size === 3,
    'healing, blessing and poison produce distinct visible impact silhouettes');
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const camp = campaignFixture(), tok = tokenFixture('witness'), origin = tokenCenter(tok);
  const map = { ...camp.maps[0], tokens: [tok] };
  const value = { activeCutIn: null } as CampaignContextValue;
  // Hidden Chromium windows do not reliably deliver compositor frames. Advance
  // the animation clock explicitly so assertions sample the same phase on every run.
  const originalFrame = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  const queued = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  window.requestAnimationFrame = callback => { queued.set(++frameId, callback); return frameId; };
  window.cancelAnimationFrame = id => { queued.delete(id); };
  const frame = (after = 65) => {
    const callbacks = [...queued.values()];
    queued.clear();
    callbacks.forEach(callback => callback(performance.now() + after));
  };
  const bindings = (heroes: typeof camp.characters) => <CampaignBindingsProvider value={value}><SceneEffectLayer
    map={map} heroes={heroes} cellPx={40} canSeeCell={key=>key!=='4,3'} canSee={() => true} /></CampaignBindingsProvider>;
  const play = async (e: SceneEffect) => { await act(async () => { showSceneEffect(e); frame() }) };
  try {
    await act(async () => root.render(bindings([])));
    const base = { mapId: map.id, origin, color: '#abcdef' };
    await play({ ...base, id: 'other', kind: 'held', targets: [], mapId: 'another-map' });
    check(!host.querySelector('circle'), 'effects from another map are ignored');
    for (const shape of ['sphere', 'cone', 'line', 'cube'] as const)
      await play({ ...base, kind: 'area', id: shape, shape, radius: 3, angle: 45, frost: true, targets: [origin] });
    check(host.querySelectorAll('clipPath').length === 4, 'all four area fronts use clipped spell footprints');
    await play({ ...base, kind: 'broken', id: 'break', targets: [{ x: 5, y: 2 }] });
    check(!!host.querySelector('path[stroke-dasharray][pathLength]'), 'broken concentration renders two retracting strands');
    await play({ ...base, kind: 'held', id: 'hold', targets: [{x:5, y:2}] });
    check(!!host.querySelector('path[pathLength]:not([stroke-dasharray])'), 'a held concentration save keeps the strand continuous');
    await act(async () => { frame(1100) });
    check(!host.querySelector('path,circle,clipPath'), 'transient effects clear after their last frame');
    for (const element of ['spark','ice','flame','steam'] as const) {
      await play({...base,id:element,kind:'surface',element,targets:[],
        cells:[{x:3,y:3,seed:true},{x:4,y:3},{x:5,y:3}]});
      check(host.querySelector('[data-wave="'+element+'"] clipPath path')?.getAttribute('d')==='M3 3h1v1h-1Z',
        element+' stops before a hidden bridge');
    }
    await act(async () => frame(1300));
    check(!host.querySelector('[data-wave]'), 'surface animations clear');
    const hero = {...camp.characters[0], concentratingSpell:'Voo'};
    tok.type = 'character';
    tok.referenceId = hero.id;
    await act(async () => root.render(bindings([hero])));
    await act(async () => root.render(bindings([{...hero, concentratingSpell:null}])));
    await act(async () => frame());
    check(!!host.querySelector('circle') && !host.querySelector('circle[stroke-dasharray]'), 'natural expiry dissolves without the broken-concentration mark');
  } finally {
    await act(async () => root.unmount());
    window.requestAnimationFrame = originalFrame;
    window.cancelAnimationFrame = originalCancel;
    host.remove();
  }
}
