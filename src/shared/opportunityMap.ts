import type {CampaignState,MapToken,OpportunityAttackPrompt} from './types';
import {isTokenNameHiddenFromPlayers} from './rulesEngine';

export function opportunityPair(c:CampaignState,p:OpportunityAttackPrompt){
  const map=c.maps.find(m=>m.id===(p.mapId??c.activeMapId));
  const source=map?.tokens.find(t=>t.id===p.reactorTokenId);
  const target=map?.tokens.find(t=>t.id===p.targetTokenId);
  if(!map||!source||!target||source===target||
    (p.reactorReferenceId&&source.referenceId!==p.reactorReferenceId)||
    (p.targetReferenceId&&target.referenceId!==p.targetReferenceId))return;
  return {map,source,target};
}

export function controlsMiniature(token:MapToken,heroId?:string){
  return !!heroId&&(token.controlledByCharacterId===heroId||
    (token.type==='character'&&token.referenceId===heroId));
}

export function opportunityView(c:CampaignState,p:OpportunityAttackPrompt,heroId?:string){
  const pair=opportunityPair(c,p);
  if(!pair)return;
  const {source,target}=pair;
  const label=(t:MapToken)=>t.isHidden||isTokenNameHiddenFromPlayers(t,c)||
    (t.stealthTotal!=null&&!controlsMiniature(t,heroId))?'???':t.name;
  const mine=controlsMiniature(source,heroId);
  return {id:p.id,mapId:pair.map.id,reactorTokenId:source.id,targetTokenId:target.id,
    reactorType:p.reactorType,reactorName:label(source),targetName:label(target),
    reactorColor:source.color,attacks:mine?p.attacks:[]};
}

export function travelInterruption(
  movers:{source:string;tokenId:string;heroId?:string}[],
  pending:{reactions:OpportunityAttackPrompt[];falls:{mapId:string;tokenId:string;characterId?:string}[];
    counterspell:boolean;paid:boolean}
){
  if(pending.counterspell)return 'Conclua a Contramágica antes de mudar de mapa.';
  if(pending.paid)return 'Aguarde a resolução da magia antes de mudar de mapa.';
  for(const mover of movers){
    if(pending.falls.some(f=>(f.mapId===mover.source&&f.tokenId===mover.tokenId)||
      (mover.heroId&&f.characterId===mover.heroId)))return 'Resolva a queda antes de mudar de mapa.';
    if(pending.reactions.some(p=>p.mapId===mover.source&&
      (p.reactorTokenId===mover.tokenId||p.targetTokenId===mover.tokenId)))
      return 'Resolva ou passe o golpe de oportunidade antes de mudar de mapa.';
  }
}
