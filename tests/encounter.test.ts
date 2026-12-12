import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {checkPositions,clearSpaces,deployGroup,expandRoster,formRanks} from '../src/shared/encounter';
import type {DeploymentCommand} from '../src/shared/types';

function setup(){
  const c=campaignFixture(),map=c.maps.find(m=>m.id===c.activeMapId)!;
  const monsters=c.compendium.monsters;
  const [small,boss]=monsters;
  small.gridSize=1;
  Object.assign(boss,{gridSize:2,isBoss:true,legendaryActionsMax:4,legendaryResistancesMax:2,bossPhases:[{id:'II'}]});
  Object.assign(map,{gridWidth:32,gridHeight:32,tokens:[],terrainCells:{},wallMeta:{},gmMarkers:[]});
  const cmd:DeploymentCommand={kind:'deploy',id:'test',hidden:true,mapId:map.id,
    cells:formRanks([small.id,boss.id],monsters,{x:10,y:10},'line',0,0)};
  return {c,map,monsters,small,boss,cmd};
}

test('Quatro formações em quatro direções respeitam o tamanho de cada criatura',()=>{
  const {map,monsters,small,boss}=setup();
  const ids=[small.id,boss.id,small.id,boss.id,small.id];
  for(const shape of ['line','wedge','ranks','circle'] as const)for(let turn=0;turn<4;turn++){
    const group=formRanks(ids,monsters,{x:15,y:15},shape,turn,1);
    assert.deepEqual(group.map(g=>g.size),[1,2,1,2,1]);
    assert.deepEqual(checkPositions(map,monsters,group),ids.map(()=>''),shape+' '+turn);
  }
  assert.throws(()=>expandRoster([{monsterId:small.id,count:Infinity}],map));
});

test('Parede e token oculto impedem o grupo inteiro. Ajuste poupa casas válidas e não move os antigos',()=>{
  const {c,map,cmd,monsters,small}=setup();
  const [a,b]=cmd.cells;
  map.tokens.push(tokenFixture('secret',{x:a.x,y:a.y,isHidden:true}));
  map.terrainCells={[b.x+1+','+(b.y+1)]:'wall'};
  cmd.cells.push({monsterId:small.id,size:1,x:27,y:29});
  assert.throws(()=>deployGroup(c,cmd),/ocupada/);
  assert.equal(map.tokens.length,1);
  const fixed=clearSpaces(map,monsters,cmd.cells);
  assert.deepEqual(fixed[2],cmd.cells[2]);
  assert.deepEqual(checkPositions(map,monsters,fixed),['','','']);
  const next=deployGroup(c,{...cmd,cells:fixed});
  assert.equal(next.maps.find(m=>m.id===map.id)!.tokens.length,4);
  assert.equal(map.tokens.length,1);
});

test('A entrada não recupera ação nem movimento, preserva a rodada e não duplica o chefe',()=>{
  const {c,map,cmd,boss}=setup();
  map.tokens=[tokenFixture('guard')];
  c.combat={active:true,round:6,currentTurnIndex:0,combatants:[
    {id:'old',tokenId:'guard',initiative:1,actionAvailable:false,remainingMoveMeters:2} as typeof c.combat.combatants[number]
  ]};
  const next=deployGroup(c,cmd,()=>.999);
  assert.equal(next.combat.round,6);
  assert.equal(next.combat.currentTurnIndex,2);
  assert.deepEqual(next.combat.combatants[2],c.combat.combatants[0]);
  assert.ok(next.combat.combatants.slice(0,2).every(cb=>cb.isHidden));
  const token=next.maps.find(m=>m.id===map.id)!.tokens[2];
  assert.equal(token.legendaryActionsRemaining,4);
  assert.equal(token.legendaryResistancesRemaining,2);
  assert.notEqual(token.bossPhases?.[0],boss.bossPhases?.[0]);
  assert.throws(()=>deployGroup(next,cmd),/já entrou/);
});

test('Mapa cheio, criatura removida e tamanho alterado nunca criam fichas parciais',()=>{
  const {c,map,cmd,monsters}=setup();
  map.gridWidth=2;map.gridHeight=2;
  const fixed=clearSpaces(map,monsters,cmd.cells);
  assert.throws(()=>deployGroup(c,{...cmd,cells:fixed}));
  map.gridWidth=32;map.gridHeight=32;
  monsters[1].gridSize=3;
  assert.throws(()=>deployGroup(c,cmd),/Tamanho/);
  monsters.splice(1,1);
  assert.throws(()=>deployGroup(c,cmd),/Ausente/);
  assert.equal(map.tokens.length,0);
});
