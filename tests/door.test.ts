import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {disarm,stepOnTraps} from '../src/shared/traps';
import {operateDoor,preserveDoors,type DoorCommand} from '../src/shared/door';
import {getEffectiveTerrainCells} from '../src/shared/rulesEngine';
import type {GmMapMarker} from '../src/shared/types';

function setup(){
  const c=campaignFixture(),h=c.characters[0],m=c.maps.find(x=>x.id===c.activeMapId)!;
  h.hp=10;h.activeConditionIds=[];
  const t=tokenFixture('hero',{type:'character',referenceId:h.id});
  const d:GmMapMarker={id:'gate',kind:'door',x:3,y:3,doorState:'locked',lockDc:13,title:'Galeria',revealed:true};
  m.gmMarkers=[d];m.tokens=[t];m.terrainCells={'3,3':'wall'};m.fogEnabled=false;
  c.combat={active:true,round:1,currentTurnIndex:0,combatants:[{...t,type:'character',id:'cb',tokenId:t.id,initiative:1,
    speedMeters:6,remainingMoveMeters:6,actionAvailable:true,actionsRemaining:1,bonusActionAvailable:true,reactionAvailable:true,effects:[]}]};
  const cmd:DoorCommand={id:d.id,mapId:m.id,revision:0,dc:13,from:'locked',to:'open'};
  return {c,t,h,m,d,cmd};
}
test('a porta usa uma só ação, abre o vão na parede e não aceita uma tentativa repetida',()=>{
  const {c,h,m,cmd}=setup();
  const {state,result}=operateDoor(c,cmd,false,h.id,'hit',()=>.99);
  assert.equal(result.roll?.die,20);
  assert.equal(result.opened,true);
  assert.equal(state.combat.combatants[0].actionsRemaining,0);
  assert.equal(getEffectiveTerrainCells(state.maps.find(x=>x.id===m.id))['3,3'],undefined);
  assert.equal(operateDoor(state,cmd,false,h.id,'again').state,state);
  const stale=structuredClone(c);
  stale.characters[0].name='Atualizado';
  const merged=preserveDoors(state,stale,false);
  assert.equal(merged.characters[0].name,'Atualizado');
  assert.equal(merged.combat.combatants[0].actionsRemaining,0);
  assert.equal(merged.maps.find(x=>x.id===m.id)?.gmMarkers?.[0].doorState,'open');
  assert.equal(getEffectiveTerrainCells(m)['3,3'],'wall');
});
test('falhar em segredo gasta a ação mas não revela a porta na Crônica pública',()=>{
  const {c,h,d,cmd}=setup();
  d.revealed=false;
  assert.equal(operateDoor(c,cmd,false,h.id,'denied').state,c);
  d.visibleToCharacterIds=[h.id];
  const {state,result}=operateDoor(c,cmd,false,h.id,'failed',()=>0);
  assert.equal(result.roll?.passed,false);
  assert.equal(state.combat.combatants[0].actionAvailable,false);
  assert.deepEqual(state.combatLog,c.combatLog);
  assert.equal(operateDoor(state,{...cmd,revision:1},false,h.id,'again').state,state);
});
test('uma criatura grande ou oculta ocupando o vão impede fechamento, inclusive pelo mestre',()=>{
  const {c,h,t,d,cmd}=setup();
  t.size=2;t.isHidden=true;
  d.doorState=cmd.from='open';cmd.to='closed';
  for(const gm of [false,true])assert.equal(operateDoor(c,cmd,gm,h.id,'blocked').state,c);
  t.size=1;
  const next=operateDoor(c,cmd,false,h.id,'closed').state;
  assert.notEqual(next,c);
  assert.equal(next.combat,c.combat);
});
test('fora de alcance, sem turno, caído ou com CD antiga não há rolagem nem custo',()=>{
  const {c,t,h,cmd}=setup();
  const blocked=()=>assert.equal(operateDoor(c,cmd,false,h.id,'no',()=>assert.fail('dado inesperado')).state,c);
  t.x=7;blocked();t.x=2;
  c.combat.currentTurnIndex=1;blocked();c.combat.currentTurnIndex=0;
  h.hp=0;blocked();h.hp=10;
  cmd.dc=10;blocked();
});

test('uma porta no mapa do grupo separado não consome a ação do combate do mestre',()=>{
  const {c,h,m,cmd}=setup();
  c.settings.mapViewMode='token-map';
  h.tokenMapId=m.id;
  c.activeMapId='outro';
  c.maps.push({...m,id:'outro',gmMarkers:[],tokens:[]});
  const next=operateDoor(c,cmd,false,h.id,'separate',()=>.99);
  assert.equal(next.result.opened,true);
  assert.equal(next.state.combat,c.combat);
  assert.equal(operateDoor(c,cmd,true,undefined,'gm').state,c);
});
test('condições incapacitantes no token bloqueiam até a porta simples',()=>{
  const {c,h,t,d,cmd}=setup();
  d.doorState=cmd.from='closed';
  t.activeConditionIds=['cond-atordoado'];
  assert.equal(operateDoor(c,cmd,false,h.id,'no').state,c);
});

function mechanism(){
  const f=setup();
  Object.assign(f.d,{kind:'trap',disarmDc:13,trapDc:17,trapDamageFormula:'4'});
  return f;
}
test('Armadilha só considera passos no chão e a casa de aterrissagem, em ordem',()=>{
  const {c,t,h,m,d}=mechanism();
  t.x=5;t.y=3;
  m.gmMarkers=[{...d,id:'end',title:'Saída',x:5},d];
  const path={mapId:m.id,tokenId:t.id,steps:[{x:3,y:3},{x:4,y:3},{x:5,y:3}]};
  const cross=()=>stepOnTraps(c,path,h.id,()=>String(Math.random()));
  t.elevationMeters=2;
  assert.equal(cross().state,c);
  t.elevationMeters=0;
  assert.equal(stepOnTraps(c,path,'other',()=>'-').state,c);
  const landing=stepOnTraps(c,{...path,steps:path.steps.slice(-1)},h.id,()=>'-');
  assert.deepEqual(landing.prompts.map(p=>p.title),['Armadilha: Saída']);
  const walk=cross();
  assert.deepEqual(walk.prompts.map(p=>p.title),['Armadilha: Galeria','Armadilha: Saída']);
  assert.equal(stepOnTraps(walk.state,path,h.id,()=>'-').prompts.length,0);
  t.x=4;
  assert.equal(cross().state,c);
});
test('Desarme verifica descoberta, localização, ação, CD própria e dispara só na falha',()=>{
  const {c,t,h,m,d,cmd}=mechanism();
  const check=(die:number)=>disarm(c,cmd,h.id,'attempt',()=>die);
  d.revealed=false;
  assert.equal(check(0).state,c);
  d.visibleToCharacterIds=[h.id];
  t.x=7;
  assert.equal(check(0).state,c);
  t.x=2;
  c.combat.combatants[0].actionsRemaining=0;
  assert.equal(check(0).state,c);
  c.combat.combatants[0].actionsRemaining=1;
  const miss=check(0);
  assert.equal(miss.prompt?.dc,17);
  assert.equal(miss.prompt?.rolledRawDamage,4);
  assert.equal(miss.state.combat.combatants[0].actionsRemaining,0);
  const success=check(.999);
  assert.equal(success.result.passed,true);
  assert.equal(success.prompt,undefined);
  const merged=preserveDoors(success.state,structuredClone(c),true);
  assert.equal(merged.combat.combatants[0].actionsRemaining,0);
  const trap=merged.maps.find(x=>x.id===m.id)!.gmMarkers![0];
  assert.equal(trap.trapDisarmed,true);
  const edited=structuredClone(merged);
  edited.maps.find(x=>x.id===m.id)!.gmMarkers![0].trapDisarmed=false;
  const rearmed=preserveDoors(merged,edited,true);
  assert.equal(rearmed.maps.find(x=>x.id===m.id)!.gmMarkers![0].trapRevision,2);
  assert.equal(disarm(rearmed,cmd,h.id,'repeat').state,rearmed);
});
