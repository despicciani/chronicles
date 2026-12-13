import type {CampaignState, TravelCommand, TacticalMap, MapToken} from './types';
import {getEffectiveTerrainCells,computeCharacterStats} from './rulesEngine';
import {prepareMapArrival} from './mapArrival';
import {switchCombatMap} from './mapCombat';
import {addLateCombatants} from './lateCombatants';

export function travelers(c:CampaignState, destination:string) {
  // Older campaigns can have several copies of a hero, including on the destination.
  const copies=c.maps.flatMap(map=>map.tokens.filter(t=>t.type==='character').map(token=>({map,token})));
  return c.characters.flatMap(hero=>{
    const matches=copies.filter(p=>p.token.referenceId===hero.id);
    const current=matches.find(p=>p.map.id===hero.tokenMapId)
      ?? matches.find(p=>p.map.id===c.activeMapId) ?? matches[0];
    return current && current.map.id!==destination ? [{...current,hero,copies:matches.length}] : [];
  });
}

// Radar placement also accepts a hero that has never had a miniature.
export function radarTravelers(c:CampaignState,destination:string,heroId:string){
  const located=travelers(c,destination).filter(p=>p.hero.id===heroId);
  if(located.length)return located;
  const hero=c.characters.find(h=>h.id===heroId);
  if(!hero||c.maps.some(m=>m.tokens.some(t=>t.type==='character'&&t.referenceId===heroId)))return [];
  const stats=computeCharacterStats(hero,c);
  const token:MapToken={
    id:'arrival-'+(c.travelRevision||0)+'-'+hero.id,name:hero.name.split(' ')[0],type:'character',
    referenceId:hero.id,x:0,y:0,size:1,hp:hero.hp,maxHp:stats.maxHp,defense:stats.defense,
    activeConditionIds:hero.activeConditionIds,isHidden:false,color:hero.playerColor||hero.tokenColor,
    frameStyle:hero.tokenFrameStyle||'gold',imageUrl:hero.portraitUrl
  };
  return [{hero,token,map:undefined,copies:0}];
}

function withoutParty(map:TacticalMap, ids:Set<string>) {
  const tokens=map.tokens.filter(t=>!(t.type==='character' && t.referenceId && ids.has(t.referenceId)));
  return tokens.length===map.tokens.length ? map : {...map,tokens};
}

export function planTravel(c:CampaignState,destination:string,heroIds:string[],anchor:TravelCommand['anchor'],view:TravelCommand['view'],avoidHazards=true,formation:TravelCommand['formation']=[],passage?:TravelCommand['passage']){
  const map=c.maps.find(m=>m.id===destination);
  if(!map || (!passage&&map.mode!=='tactical')) throw Error('Escolha um mapa tático.');
  if(!anchor || !Number.isInteger(anchor.x)||!Number.isInteger(anchor.y)||anchor.x<0||anchor.y<0||
    anchor.x>=map.gridWidth||anchor.y>=map.gridHeight) throw Error('Escolha uma casa no mapa.');
  if(view!=='radar' && view!=='token-map' && view!=='follow-gm') throw Error('Escolha quem acompanha a viagem.');
  const ids=new Set(heroIds);
  if(!ids.size)throw Error('Selecione ao menos um herói.');
  if(view==='radar'&&heroIds.length!==1)throw Error('O radar envia um herói por vez.');
  const choices=view==='radar'?radarTravelers(c,destination,heroIds[0]):travelers(c,destination);
  const party=choices.filter(p=>ids.has(p.hero.id));
  if(party.length!==heroIds.length || party.length!==ids.size)throw Error('O grupo mudou. Confira os viajantes.');
  if(passage){
    const gate=c.maps.find(m=>m.id===passage.sourceId)?.gmMarkers?.find(p=>p.kind==='secret'&&p.id===passage.markerId);
    if(!gate||gate.targetMapId!==destination||party.some(p=>p.map?.id!==passage.sourceId)||
      (gate.targetMarkerId&&!map.gmMarkers?.some(p=>p.id===gate.targetMarkerId)))
      throw Error('A passagem ou o grupo mudou. Confira a conexão.');
  }
  const destinationMap=withoutParty(map,ids);
  const tokens=party.map(p=>p.token);
  if(new Set(tokens.map(t=>t.id)).size!==tokens.length || tokens.some(t=>destinationMap.tokens.some(d=>d.id===t.id)))
    throw Error('Há miniaturas com o mesmo identificador. Confira os mapas.');
  let placement=destinationMap;
  if(avoidHazards && map.elementalSurfaces){
    const terrainCells=getEffectiveTerrainCells(map);
    const wallMeta={...map.wallMeta};
    for(const [cell,kind] of Object.entries(map.elementalSurfaces)){
      if(kind==='water')continue;
      terrainCells[cell]='wall';
      delete wallMeta[cell];
    }
    // Effective terrain already includes the actual door states.
    placement={...destinationMap,terrainCells,wallMeta,gmMarkers:map.gmMarkers?.filter(m=>m.kind!=='door')};
  }
  if(typeof avoidHazards!=='boolean')throw Error('Confira as superfícies de chegada.');
  if(!Array.isArray(formation)||formation.length>party.length||(view==='radar'&&formation.length))
    throw Error('Confira a formação do grupo.');
  const reserved=new Map<string,TravelCommand['anchor']>();
  for(const spot of formation){
    const member=party.find(p=>p.hero.id===spot?.heroId);
    if(!member||reserved.has(member.token.id)||!Number.isInteger(spot.x)||!Number.isInteger(spot.y)||
      spot.x<0||spot.y<0||spot.x>=map.gridWidth||spot.y>=map.gridHeight)
      throw Error('Confira as posições reservadas.');
    reserved.set(member.token.id,{x:spot.x,y:spot.y});
  }
  // Place reserved footprints before the automatic search, then restore roster numbering.
  const ordered=reserved.size?[...tokens].sort((a,b)=>Number(reserved.has(b.id))-Number(reserved.has(a.id))):tokens;
  const arrival=prepareMapArrival(destinationMap,ordered,c,anchor,placement,reserved);
  if(!arrival)throw Error('Falta espaço para o grupo inteiro. Escolha menos heróis ou outro mapa.');
  const positions=new Map(arrival.tokens.slice(-party.length).map(t=>[t.id,t]));
  const placed=tokens.map(t=>positions.get(t.id)!);
  arrival.tokens=[...destinationMap.tokens,...placed];
  const passengers=party.map(({hero,map,token},i)=>({
    heroId:hero.id,source:map?.id??'',tokenId:token.id,x:placed[i].x,y:placed[i].y,size:token.size
  }));
  const command:TravelCommand={kind:'travel',...(passage?{passage}:{}),...(formation.length?{formation}:{}),avoidHazards,destination,from:c.activeMapId,revision:c.travelRevision||0,anchor,view,passengers};
  return {command,arrival,ids,placed,destinationMap};
}

export function travelParty(c:CampaignState,cmd:TravelCommand){
  if(cmd.from!==c.activeMapId || cmd.revision!==(c.travelRevision||0) || !Array.isArray(cmd.passengers) ||
      cmd.passengers.length>c.characters.length) throw Error('A mesa mudou. Confira a viagem.');
  const {command,arrival,ids}=planTravel(c,cmd.destination,cmd.passengers.map(p=>p.heroId),cmd.anchor,cmd.view,cmd.avoidHazards,cmd.formation,cmd.passage);
  if(command.passengers.some((p,i)=>{
    const seen=cmd.passengers[i];
    return seen.source!==p.source||seen.tokenId!==p.tokenId||seen.size!==p.size||seen.x!==p.x||seen.y!==p.y||seen.heroId!==p.heroId;
  }))throw Error('A chegada mudou. Confira as novas posições antes de viajar.');
  const staying=new Map(travelers(c,cmd.destination).map(p=>[p.hero.id,p.map.id]));
  const next=switchCombatMap(c,{
    ...c, travelRevision:(c.travelRevision||0)+1,
    activeMapId:cmd.view==='radar'?c.activeMapId:cmd.destination,
    settings:{...c.settings,mapViewMode:cmd.view==='radar'?'token-map':cmd.view,playerVisibleMapId:cmd.view==='follow-gm'?cmd.destination:
      (c.settings.mapViewMode==='gm-peek'||(cmd.view==='radar'&&c.settings.mapViewMode==='token-map'))?c.settings.playerVisibleMapId||c.activeMapId:c.activeMapId},
    characters:c.characters.map(h=>ids.has(h.id)?{...h,tokenMapId:cmd.destination}:
      staying.has(h.id)?{...h,tokenMapId:staying.get(h.id)}:h),
    maps:c.maps.map(m=>m.id===cmd.destination?{...m,...arrival}:withoutParty(m,ids))
  });
  return addLateCombatants(c,next).next;
}
