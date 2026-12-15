import type {CampaignState,VitalityRecord} from './types';

// An explicit origin never falls through to an unrelated copy after a map change.
export function impactMap(state:CampaignState,id:string,mapId?:string){
  const preferred=state.maps.find(m=>m.id===(mapId??state.activeMapId));
  if(preferred?.tokens.some(t=>t.id===id))return preferred;
  if(mapId!==undefined)return;
  const candidates=state.maps.filter(m=>m.tokens.some(t=>t.id===id));
  if(candidates.length===1)return candidates[0];
}

/** A manual impact may consume a recorded hit only once, on its original target. */
export function recordedImpact(state:CampaignState,rollId:string,tokenId:string,amount:number,heal:boolean){
  const roll=state.rollLog.find(row=>row.id===rollId);
  if(!roll || roll.applied || roll.hitStatus==='miss' || roll.targetTokenId!==tokenId ||
    !roll.damageTotal || roll.damageTotal<=0 || heal!==(roll.damageType?.toLowerCase()==='cura'))return;
  if(amount!==roll.damageTotal && (heal || amount!==Math.floor(roll.damageTotal/2)))return;
  const origin=roll.impactOrigin;
  const map=impactMap(state,tokenId,origin?.mapId);
  const token=map?.tokens.find(t=>t.id===tokenId);
  if(!map || !token)return;
  if(origin && (origin.type!==token.type || origin.referenceId!==token.referenceId))return;
  if(!origin && state.maps.filter(m=>m.tokens.some(t=>t.id===tokenId)).length!==1)return;
  return {mapId:map.id,damageType:roll.damageType};
}

export function originalToken(state:CampaignState,record:VitalityRecord){
  if(!record.tokenId)return;
  const matches=state.maps.flatMap(map=>record.mapId!==undefined&&map.id!==record.mapId?[]:
    map.tokens.filter(t=>t.id===record.tokenId&&
      (!record.originalTarget||(record.originalTarget.type===t.type&&record.originalTarget.referenceId===t.referenceId))&&
      (!record.characterId||
      (t.type==='character'&&t.referenceId===record.characterId))).map(token=>({mapId:map.id,token})));
  if(matches.length===1)return matches[0];
}

export function authorityKey(mapId:string|undefined,id:string){
  return JSON.stringify([mapId,id]);
}
