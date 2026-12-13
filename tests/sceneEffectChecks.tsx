import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import {ProjectileVfxCanvas} from '../src/components/ProjectileVfxCanvas';
import { SceneEffectLayer } from '../src/components/stage/SceneEffectLayer';
import {partyNames,type PartyLook} from '../src/shared/strikeHero';
import {strikeScenes} from '../src/shared/strikeScenes';
import {paintStrike} from '../src/components/stage/pixelStage';
import {paintProjectile,projectileAnimation} from '../src/components/stage/projectileFrames';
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
  const spells=['blessing','heal','curse','arcane','poison','necrotic'] as const;
  for(const time of [225,520]){
    const masks=spells.map(kind=>{
      const event=projectileAnimation({kind,id:'spell',mapId:'arena',fromX:.25,fromY:1,toX:1.25,toY:1,flightMs:360},0);
      ctx.clearRect(0,0,100,100);
      paintProjectile(ctx,event,time,48);
      const pixels=ctx.getImageData(0,0,100,100).data;
      return Array.from(pixels.filter((_,i)=>i%4===3)).map(v=>v>110?'1':'0').join('');
    });
    check(masks.every(mask=>mask.includes('1'))&&new Set(masks).size===spells.length,
      'six distinct spell silhouettes without color at '+time+' ms');
    check(ctx.globalAlpha===1&&ctx.globalCompositeOperation==='source-over'&&ctx.getTransform().isIdentity,
      'casting restores the surface at '+time+' ms');
  }
  const film=document.createElement('canvas');
  film.width=224;film.height=104;
  const pen=film.getContext('2d',{willReadFrequently:true})!;
  for(const [,styles] of strikeScenes)for(const [pose,,style] of styles){
    const models=Object.keys(partyNames) as PartyLook[];
    const images=models.map(heroLook=>{
      paintStrike(pen,240,{id:'cast',heroLook,damage:7,max:8,...style});
      const image=pen.getImageData(20,32,60,55).data;
      paintStrike(pen,760,{id:'cast',heroLook,damage:7,max:8,...style});
      return image.reduce((h,v)=>Math.imul(h^v,16777619),0);
    });
    check(new Set(images).size===models.length&&pen.getTransform().isIdentity,
      'five distinct party models in '+pose);
  }
  for(const ms of [240,1080]){
    const models=Object.keys(partyNames) as PartyLook[];
    const masks=models.map(defenderLook=>{
      paintStrike(pen,ms,{id:'versus',kind:'slash',ranged:false,heroLook:'azar',defenderLook,damage:7,max:8});
      return pen.getImageData(128,20,95,70).data.reduce((h,v)=>Math.imul(h^v,16777619),0);
    });
    check(new Set(masks).size===models.length,'five distinct defenders at '+ms+' ms');
  }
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
    const strikes=[8,288].map((x,i)=>({
      id:'pair-'+i,mapId:'big',fromX:x-.5,fromY:x+.5,toX:x+.5,toY:x+.5,flightMs:360,
      kind:'slash' as const,melee:i?'hammer' as const:'dagger' as const
    }));
    const board=(id:string,px:number)=><ProjectileVfxCanvas projectiles={strikes}
      mapId={id} cellPx={px} gridWidth={300} gridHeight={300}/>;
    const layers=()=>Array.from(host.querySelectorAll<HTMLCanvasElement>('canvas:not([hidden])'));
    await act(async()=>root.render(board('big',48)));
    frame(360);
    const drawn=layers();
    check(drawn.length===2&&drawn.every(c=>c.width===672&&c.height===576),
      'two distant hits on a 14400 px map retain two physical pixels per screen pixel');
    check(drawn.every(c=>{
      const data=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
      return data.some((channel,i)=>i%4===3&&channel>200);
    }),'both local canvases contain visible silhouettes at contact');
    await act(async()=>root.render(board('big',72)));
    frame(370);
    check(layers().every((c,i)=>parseFloat(c.style.left)===(strikes[i].fromX-3)*72),
      'zoom keeps simultaneous hits anchored at their map coordinates');
    await act(async()=>root.render(board('other',72)));
    check(layers().length===0,'switching maps hides the previous strikes immediately');
    await act(async()=>root.render(board('big',48)));
    frame(1400);
    check(layers().length===0&&drawn.every(c=>c.width===1&&c.height===1),'idle canvases release their backing stores');
  } finally {
    await act(async () => root.unmount());
    window.requestAnimationFrame = originalFrame;
    window.cancelAnimationFrame = originalCancel;
    host.remove();
  }
}
