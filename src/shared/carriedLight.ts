import type {CampaignState,MapToken,TacticalMap} from './types';
import {resolveViewedMapId} from './rulesEngine';
import {getCharacterAvailableLightOptions,revealFogCellsAroundToken,TOKEN_LIGHT_PRESETS,type ResolvedLightOption} from './mapLighting';

export type LightChoice={mapId:string;tokenId:string;revision:number;source:string};
export function carriedOptions(c:CampaignState,token:MapToken,gm:boolean){
  const hero=token.type==='character'&&c.characters.find(h=>h.id===token.referenceId);
  const owned=hero?getCharacterAvailableLightOptions(hero,c).toggleOptions:[];
  const options:ResolvedLightOption[]=gm?[...TOKEN_LIGHT_PRESETS,...owned]:[TOKEN_LIGHT_PRESETS[0],...owned];
  return options;
}

export function changeCarriedLight(c:CampaignState,q:LightChoice,owner?:string):CampaignState{
  const gm=owner===undefined;
  const map=c.maps.find(m=>m.id===q.mapId&&m.id===resolveViewedMapId(c,gm?'gm':'player',owner));
  const token=map?.tokens.find(t=>t.id===q.tokenId);
  if(!map||!token||!gm&&!(token.type==='character'&&token.referenceId===owner||token.controlledByCharacterId===owner))
    throw Error('Selecione uma miniatura que você controla.');
  if((token.lightRevision??0)!==q.revision)throw Error('A iluminação mudou. Confira a fonte atual.');
  const option=carriedOptions(c,token,gm).find(o=>o.id===q.source);
  if(!option)throw Error('Essa fonte não está disponível na ficha.');
  if(option.id===(token.lightSource||'none'))return c;
  const next:MapToken={...token,lightRevision:q.revision+1,lightSource:option.id,lightMode:option.mode,
    lightRadiusMeters:option.radiusMeters||undefined,lightLabel:option.id==='none'?undefined:option.label};
  const updated={...map,tokens:map.tokens.map(t=>t===token?next:t)};
  if(option.mode==='shared'&&map.fogEnabled)
    updated.revealedCells=revealFogCellsAroundToken(updated,next,c.settings.gridSquareMeters||1.5,c);
  return {...c,maps:c.maps.map(m=>m===map?updated:m)};
}

// Preserve the light chosen during another client's sheet edit and the newly explored cells.
export function preserveCarriedLights(c:CampaignState,incoming:CampaignState){
  let changed=false;
  const maps=incoming.maps.map(map=>{
    const old=c.maps.find(m=>m.id===map.id);
    if(!old)return map;
    const byId=new Map(old.tokens.map(t=>[t.id,t]));
    let stale=false;
    const tokens=map.tokens.map(t=>{
      const live=byId.get(t.id);
      if(!live||live.type!==t.type||live.referenceId!==t.referenceId||
        live.lightRevision===t.lightRevision&&live.lightSource===t.lightSource&&live.lightMode===t.lightMode&&
        live.lightRadiusMeters===t.lightRadiusMeters&&live.lightLabel===t.lightLabel)return t;
      changed=stale=true;
      return {...t,lightRevision:live.lightRevision,lightSource:live.lightSource,lightMode:live.lightMode,
        lightRadiusMeters:live.lightRadiusMeters,lightLabel:live.lightLabel};
    });
    return stale?{...map,tokens,revealedCells:[...new Set([...(map.revealedCells||[]),...(old.revealedCells||[])])]}:map;
  });
  return changed?{...incoming,maps}:incoming;
}
