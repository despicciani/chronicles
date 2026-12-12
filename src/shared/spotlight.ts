import type {CampaignState,RpSpotlightEntry,RpSpotlightState} from './types';
import {isTokenNameHiddenFromPlayers} from './rulesEngine';

export const sides=['left','right'] as const;
type Side=typeof sides[number];
export type StageChange=
  | {kind:'enter';entry:RpSpotlightEntry;expected?:string}
  | {kind:'leave';side:Side|'all';expected?:string};

export function stageSource(c:CampaignState,e:RpSpotlightEntry){
  const hero=e.characterId?c.characters.find(h=>h.id===e.characterId):undefined;
  const map=c.maps.find(m=>m.id===(e.mapId||c.activeMapId));
  const token=map?.tokens.find(t=>e.tokenId?t.id===e.tokenId:hero&&t.type==='character'&&t.referenceId===hero.id);
  return {hero,token,map};
}

export function stageView(c:CampaignState,state:RpSpotlightState,gm:boolean,player:string){
  const result:RpSpotlightState={left:null,right:null};
  for(const side of sides){
    const e=state[side];
    if(!e)continue;
    const {hero,token}=stageSource(c,e);
    if(e.characterId&&!hero||e.tokenId&&!token)continue;
    if(!gm&&token?.isHidden&&!c.characters.some(h=>h.ownerPlayerId===player&&token.visibleToCharacterIds?.includes(h.id)))continue;
    const masked=!gm&&token&&isTokenNameHiddenFromPlayers(token,c);
    result[side]={...e,speakerName:masked?'???':hero?.name||token?.name||'???',
      subtitle:masked?undefined:hero?.forms?.find(f=>f.id===hero.activeFormId)?.name||(token?.isBoss?token.bossTitle||'Chefe':undefined),
      portraitUrl:hero?.portraitUrl||token?.imageUrl,frameStyle:hero?.tokenFrameStyle||token?.frameStyle,
      color:hero?.playerColor||token?.color||'#d4ad5c'};
  }
  return result;
}

export function changeStage(c:CampaignState,state:RpSpotlightState,change:StageChange,gm:boolean,player:string):RpSpotlightState{
  const next={...state};
  const mayEdit=(e:RpSpotlightEntry)=>gm||!!e.characterId&&c.characters.some(h=>h.id===e.characterId&&h.ownerPlayerId===player);
  if(change.kind==='leave'){
    if(change.side==='all'&&gm)return {left:null,right:null};
    if(change.side==='all'||!sides.includes(change.side))return state;
    const old=state[change.side];
    if(!old||old.id!==change.expected||!mayEdit(old))return state;
    next[change.side]=null;
    return next;
  }
  const e=change.entry;
  if(!e||!sides.includes(e.slot)||!mayEdit(e)||typeof e.dialogue!=='string'||
    !['normal','whisper','epic','intense','serious'].includes(e.tone))return state;
  const {hero,token,map}=stageSource(c,e);
  if(!map||(!hero&&!token)||(e.characterId&&!hero)||(e.tokenId&&!token))return state;
  if(token&&(hero?token.type!=='character'||token.referenceId!==hero.id:token.type==='character'))return state;
  const same=(old:RpSpotlightEntry|null)=>!!old&&(hero?old.characterId===hero.id:old.tokenId===token?.id&&old.mapId===map.id);
  let side=e.slot;
  const other=side==='left'?'right':'left';
  if(state[side]?.id!==change.expected){
    if(change.expected||state[other]||same(state[side]))return state;
    side=other;
  }
  if(!gm&&state[side]&&!same(state[side])){
    if(state[other]&&!same(state[other]))return state;
    side=other;
  }
  for(const k of sides)if(same(next[k]))next[k]=null;
  next[side]={id:e.id,slot:side,mapId:map.id,characterId:hero?.id,tokenId:e.tokenId,
    speakerName:hero?.name||token?.name||'???',color:'#d4ad5c',dialogue:e.dialogue.trim().slice(0,500),
    tone:e.tone,updatedAt:e.updatedAt};
  return stageView(c,next,true,player);
}
