import type {CampaignState,MapToken,SecretPassageAlert} from './types';
import {planTravel,travelParty,travelers} from './partyTravel';
import {prepareMapArrival} from './mapArrival';
import {switchCombatMap} from './mapCombat';
import {addLateCombatants} from './lateCombatants';

export type Crossing=Pick<SecretPassageAlert,'sourceMapId'|'markerId'|'targetMapId'|'tokenId'>;

export function nearPassage(t:MapToken,p:{x:number;y:number}){
  return !(t.elevationMeters && t.elevationMeters>0) &&
    p.x>=t.x-1 && p.x<=t.x+t.size && p.y>=t.y-1 && p.y<=t.y+t.size;
}

export function passageInfo(c:CampaignState,q:Crossing,heroId?:string){
  const source=c.maps.find(m=>m.id===q.sourceMapId);
  const entry=source?.gmMarkers?.find(p=>p.kind==='secret'&&p.id===q.markerId);
  const token=source?.tokens.find(t=>t.id===q.tokenId);
  if(!source||!entry||!token)throw Error('A passagem ou a miniatura mudou de lugar.');
  if(heroId!==undefined){
    if(token.type!=='character'||token.referenceId!==heroId||
      !(entry.revealed||entry.visibleToCharacterIds?.includes(heroId)))throw Error('Passagem indisponível para este herói.');
    if(!nearPassage(token,entry))throw Error('Aproxime-se da passagem no chão.');
  }
  const target=c.maps.find(m=>m.id===entry.targetMapId);
  const exit=target?.gmMarkers?.find(p=>p.id===entry.targetMarkerId);
  return {source,entry,token,target,exit};
}

export function crossPassage(c:CampaignState,q:Crossing,heroId?:string){
  const {source,entry,token,target,exit}=passageInfo(c,q,heroId);
  if(!target||target.id===source.id||target.id!==q.targetMapId||entry.targetMarkerId&&!exit)
    throw Error('Confira a conexão da passagem com o mestre.');
  if(token.type==='character'){
    const traveler=travelers(c,target.id).find(p=>p.hero.id===token.referenceId);
    if(traveler?.token.id!==token.id||traveler.map.id!==source.id)throw Error('Confira a posição atual do herói.');
    const anchor={x:exit?.x??Math.min(2,target.gridWidth-1),y:exit?.y??Math.min(2,target.gridHeight-1)};
    return travelParty(c,planTravel(c,target.id,[traveler.hero.id],anchor,'radar',true,[],{sourceId:source.id,markerId:entry.id}).command);
  }
  if(target.tokens.some(t=>t.id===token.id))throw Error('Miniatura duplicada no destino.');
  const arrival=prepareMapArrival(target,[token],c,exit);
  if(!arrival)throw Error('Não há espaço na saída da passagem.');
  const next=switchCombatMap(c,{...c,travelRevision:(c.travelRevision||0)+1,
    maps:c.maps.map(m=>m===target?{...m,...arrival}:m===source?{...m,tokens:m.tokens.filter(t=>t!==token)}:m)});
  return addLateCombatants(c,next).next;
}
