import {MATERIALS} from './materials';
import {visibleForScene} from './strikeFoe';
import type {Character,PixelStrikeCue,TacticalMap,TokenFrameStyle} from './types';

export const partyNames={azar:'Azar',aurora:'Aurora',cezar:'Cezar',prowler:'Prowler',nikita:'Nikita'} as const;
export type PartyLook=keyof typeof partyNames;
export function partyLook(look:unknown):look is PartyLook{
  return typeof look==='string'&&Object.hasOwn(partyNames,look);
}
export const strikeLooks={
  lion:'Leão da Aurora',raven:'Corvo do Véu',stag:'Cervo da Mata',
  moon:'Oráculo Lunar',oni:'Máscara de Brasas',rose:'Rosa de Ferro',...partyNames
};
export type StrikeLook=keyof typeof strikeLooks;
export function validLook(value:unknown):value is StrikeLook{
  return typeof value==='string'&&Object.hasOwn(strikeLooks,value);
}

const finishes={
  gold:['#8b4520','#efa837','#fff1ae'],runic:['#474e7d','#9aace1','#e4fbff'],
  emerald:['#125548','#39bf87','#c0ffb3'],crimson:['#751831','#df3849','#ffc08d'],
  arcane:['#29318a','#547bff','#a8efff']
} as const;
export function trimColors(frame:TokenFrameStyle='gold'){
  const m=MATERIALS.find(x=>x.id===frame);
  if(m)return [m.mid,m.light,m.edge];
  return Object.hasOwn(finishes,frame)?finishes[frame as keyof typeof finishes]:finishes.gold;
}

// Resolve at impact. Replays must not depend on later sheet edits or carry the actor's identity.
export function heroCostume(map:TacticalMap|undefined,heroes:Character[]|undefined,characterId?:string,tokenId?:string):
  Pick<PixelStrikeCue,'heroLook'|'heroTrim'>{
  if(!map||!heroes||(!characterId&&!tokenId))return {};
  const actors=map.tokens.filter(t=>t.type==='character'&&(tokenId?t.id===tokenId:t.referenceId===characterId));
  if(actors.length!==1||!visibleForScene(map,actors[0]))return {};
  const hero=heroes.find(h=>h.id===actors[0].referenceId);
  if(!hero||!validLook(hero.strikeLook)||(characterId&&characterId!==hero.id))return {};
  const frame=hero.tokenFrameStyle;
  const heroTrim=frame&&(Object.hasOwn(finishes,frame)||MATERIALS.some(m=>m.id===frame))?frame:'gold';
  return {heroLook:hero.strikeLook,heroTrim};
}
