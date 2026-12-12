import {doesTokenCollideAt,getEffectiveTerrainCells,getEffectiveWallMeta} from './rulesEngine';
import {addLateCombatants} from './lateCombatants';
import type {CampaignState,DeploymentCell,DeploymentCommand,MapToken,MonsterDef,TacticalMap} from './types';

export type Formation='ranks'|'line'|'wedge'|'circle';
export type Position={x:number;y:number};
export function getMonsterGridSize(mon:MonsterDef){
  if(typeof mon.gridSize==='number'&&mon.gridSize>=1)return Math.min(8,Math.round(mon.gridSize));
  return mon.size==='Colossal'?4:mon.size==='Enorme'?3:mon.size==='Grande'?2:1;
}

export function formRanks(ids:string[],monsters:MonsterDef[],origin:Position,shape:Formation,rotation:number,gap:number){
  const sizes=ids.map(id=>{const m=monsters.find(m=>m.id===id);return m?getMonsterGridSize(m):1;});
  const stride=Math.max(1,...sizes)+gap;
  const columns=shape==='line'?ids.length:Math.ceil(Math.sqrt(ids.length));
  return ids.map((monsterId,i)=>{
    let row=Math.floor(i/columns);
    const width=Math.min(columns,ids.length-row*columns);
    let x=(i%columns-(width-1)/2)*stride;
    let y=(row-(Math.ceil(ids.length/columns)-1)/2)*stride;
    if(shape==='wedge'){
      row=Math.ceil(i/2);
      x=(i%2?-1:1)*row*stride;y=row*stride;
    }else if(shape==='circle'&&ids.length>1){
      const angle=i*2*Math.PI/ids.length;
      const radius=stride*Math.SQRT2/(2*Math.sin(Math.PI/ids.length));
      x=radius*Math.sin(angle);y=-radius*Math.cos(angle);
    }
    for(let j=0;j<rotation%4;j++)[x,y]=[-y,x];
    const size=sizes[i],half=(size-1)/2;
    return {monsterId,x:origin.x+Math.round(x-half),y:origin.y+Math.round(y-half),size};
  });
}

export function checkPositions(map:TacticalMap,monsters:MonsterDef[],cells:DeploymentCell[]){
  const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
  return cells.map(({x,y,size,monsterId},i)=>{
    const m=monsters.find(mon=>mon.id===monsterId);
    if(!m)return 'Ausente do bestiário';
    if(getMonsterGridSize(m)!==size)return 'Tamanho alterado';
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+size>map.gridWidth||y+size>map.gridHeight)return 'Fora do mapa';
    if(doesTokenCollideAt(map.tokens,x,y,size,undefined,true,terrain,walls))return 'Casa ocupada ou bloqueada';
    if(cells.some((c,j)=>i!==j&&x<c.x+c.size&&x+size>c.x&&y<c.y+c.size&&y+size>c.y))return 'Sobreposição';
    return '';
  });
}

// Keep valid positions fixed. Resolve blocked places by walking outward in rings.
export function clearSpaces(map:TacticalMap,monsters:MonsterDef[],cells:DeploymentCell[]){
  const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
  const errors=checkPositions(map,monsters,cells);
  const occupied=cells.filter((_,i)=>!errors[i]);
  return cells.map((c,i)=>{
    if(!errors[i])return c;
    const mon=monsters.find(m=>m.id===c.monsterId);
    if(!mon)return c;
    const size=getMonsterGridSize(mon);
    const startX=Math.max(0,Math.min(c.x,map.gridWidth-size));
    const startY=Math.max(0,Math.min(c.y,map.gridHeight-size));
    function available(x:number,y:number){
      if(x<0||y<0||x+size>map.gridWidth||y+size>map.gridHeight)return;
      if(occupied.some(b=>x<b.x+b.size&&x+size>b.x&&y<b.y+b.size&&y+size>b.y))return;
      if(doesTokenCollideAt(map.tokens,x,y,size,undefined,true,terrain,walls))return;
      const pos={x,y,size,monsterId:c.monsterId};
      occupied.push(pos);
      return pos;
    }
    for(let r=0;r<Math.max(map.gridWidth,map.gridHeight);r++){
      for(let j=0;j<=2*r;j++){
        const d=(j%2?-1:1)*Math.ceil(j/2);
        const pos=available(startX+d,startY-r)||available(startX+r,startY+d)||
          available(startX+d,startY+r)||available(startX-r,startY+d);
        if(pos)return pos;
      }
    }
    return c;
  });
}

export function placeGroup(c:CampaignState,cmd:DeploymentCommand){
  const map=c.maps.find(m=>m.id===cmd.mapId);
  if(!map)throw Error('O mapa foi removido.');
  if(!Array.isArray(cmd.cells)||!cmd.cells.length||cmd.cells.length>map.gridWidth*map.gridHeight||
    typeof cmd.id!=='string'||!cmd.id||typeof cmd.hidden!=='boolean')throw Error('Confira a formação.');
  const prefix='wave-'+cmd.id+'-';
  if(map.tokens.some(t=>t.id.startsWith(prefix)))throw Error('Este grupo já entrou no mapa.');
  const issue=checkPositions(map,c.compendium.monsters,cmd.cells).find(Boolean);
  if(issue)throw Error(issue+'. Confira as posições antes de chamar o grupo.');
  const tokens=[...map.tokens];
  cmd.cells.forEach(({x,y,size,monsterId},i)=>{
    const mon=c.compendium.monsters.find(m=>m.id===monsterId)!;
    let number=1;
    const names=new Set(tokens.map(t=>t.name));
    while(names.has(mon.name+' #'+number))number++;
    const token:MapToken={
      id:prefix+i,name:mon.isBoss?mon.name:mon.name+' #'+number,
      referenceId:mon.id,type:'monster',x,y,size,hp:mon.maxHp,maxHp:mon.maxHp,defense:mon.defense,
      activeConditionIds:[],isHidden:cmd.hidden,color:mon.tokenColor,imageUrl:mon.imageUrl,
      frameStyle:mon.isBoss?'crimson':undefined,hideNameFromPlayers:mon.hideNameFromPlayers,
      hideAcFromPlayers:mon.hideAcFromPlayers,hideHpFromPlayers:mon.hideHpFromPlayers,
      isBoss:mon.isBoss,bossTitle:mon.bossTitle,bossPhase:mon.isBoss?1:undefined,
      bossPhase2HpPct:mon.bossPhase2HpPct,bossPhase2Title:mon.bossPhase2Title,
      bossPhases:mon.bossPhases?.map(p=>({...p})),triggeredBossPhaseIds:[],
      legendaryActionsMax:mon.isBoss?(mon.legendaryActionsMax??3):undefined,
      legendaryActionsRemaining:mon.isBoss?(mon.legendaryActionsMax??3):undefined,
      legendaryResistancesMax:mon.isBoss?(mon.legendaryResistancesMax??3):undefined,
      legendaryResistancesRemaining:mon.isBoss?(mon.legendaryResistancesMax??3):undefined,
    };
    tokens.push(token);
  });
  return {...c,maps:c.maps.map(m=>m===map?{...m,tokens}:m)};
}

export function deployGroup(c:CampaignState,cmd:DeploymentCommand,random=Math.random){
  return addLateCombatants(c,placeGroup(c,cmd),random).next;
}

export function expandRoster(entries:{monsterId:string;count:number}[],map:TacticalMap){
  const ids:string[]=[];
  for(const {monsterId,count} of entries){
    if(!Number.isSafeInteger(count)||count<=0||count+ids.length>map.gridWidth*map.gridHeight)
      throw Error('A quantidade de criaturas não cabe neste mapa.');
    for(let i=0;i<count;i++)ids.push(monsterId);
  }
  return ids;
}
