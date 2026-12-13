import type {CampaignState,VitalityRecord} from './types';

// An explicit origin never falls through to an unrelated copy after a map change.
export function impactMap(state:CampaignState,id:string,mapId?:string){
  const preferred=state.maps.find(m=>m.id===(mapId??state.activeMapId));
  if(preferred?.tokens.some(t=>t.id===id))return preferred;
  if(mapId!==undefined)return;
  const candidates=state.maps.filter(m=>m.tokens.some(t=>t.id===id));
  if(candidates.length===1)return candidates[0];
}

export function originalToken(state:CampaignState,record:VitalityRecord){
  if(!record.tokenId)return;
  const matches=state.maps.flatMap(map=>record.mapId!==undefined&&map.id!==record.mapId?[]:
    map.tokens.filter(t=>t.id===record.tokenId&&(!record.characterId||
      (t.type==='character'&&t.referenceId===record.characterId))).map(token=>({mapId:map.id,token})));
  if(matches.length===1)return matches[0];
}

export function authorityKey(mapId:string|undefined,id:string){
  return JSON.stringify([mapId,id]);
}
