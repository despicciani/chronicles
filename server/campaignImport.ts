import {randomUUID} from 'node:crypto';
import type {CampaignState} from '../src/shared/types';

function distinctIds(rows:unknown):boolean{
  if(!Array.isArray(rows))return false;
  const ids=new Set<string>();
  for(const row of rows){
    if(typeof row?.id!=='string'||!row.id.trim()||ids.has(row.id))return false;
    ids.add(row.id);
  }
  return true;
}

export function validCampaignImport(value:unknown):value is CampaignState{
  const c=value as CampaignState;
  if(!c||typeof c.name!=='string'||!c.name.trim()||!c.compendium||!c.settings||
     !distinctIds(c.characters)||!distinctIds(c.maps)||!c.maps.length)return false;
  const book=c.compendium;
  if(![book.attributes,book.skills,book.races,book.classes,book.items,book.abilities,book.monsters]
    .every(Array.isArray))return false;
  for(const list of [c.npcs,c.quests,c.gmNotes,c.rollLog,c.combat?.combatants,c.groupTreasury?.items,
    book.conditions,c.chatLog,c.combatLog,c.questLog]){
    if(list!=null&&!Array.isArray(list))return false;
  }
  return c.maps.every(m=>typeof m.name==='string'&&distinctIds(m.tokens)&&
    Number.isFinite(m.gridWidth)&&m.gridWidth>0&&Number.isFinite(m.gridHeight)&&m.gridHeight>0)&&
    c.characters.every(h=>typeof h.name==='string'&&h.name.trim()&&Array.isArray(h.inventory));
}

// Map tokens, initiative and player assignments refer to hero IDs. Only the
// physical vault entries must be independent from the original campaign.
export function independentCampaign(source:CampaignState,files:string[],starter=false):CampaignState{
  const proposed=typeof source.id==='string'?source.id.trim():'';
  const safe=/^[a-zA-Z0-9_-]{1,120}$/.test(proposed)&&!/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(proposed);
  const names=new Set(files.map(file=>file.toLowerCase()));
  const file=proposed.toLowerCase()+'.json';
  const duplicate=names.has(file)||names.has(file+'.previous');
  return {
    ...source,
    id:safe&&!duplicate?proposed:'camp-'+randomUUID(),
    name:source.name.trim()+(duplicate?(starter?' · Inicial':' · Cópia'):''),
    updatedAt:new Date().toISOString(),
    activeMapId:source.maps.some(m=>m.id===source.activeMapId)?source.activeMapId:source.maps[0].id,
    characters:source.characters.map(h=>({...h,vaultId:'hero-'+randomUUID(),lastSyncedAt:undefined})),
    maps:source.maps.map(m=>({...m,templates:m.templates??[],sceneNpcIds:m.sceneNpcIds??[],revealedCells:m.revealedCells??[]})),
    groupTreasury:source.groupTreasury??{gold:0,items:[]},
    rollLog:source.rollLog??[],npcs:source.npcs??[],gmNotes:source.gmNotes??[],quests:source.quests??[],
  };
}
