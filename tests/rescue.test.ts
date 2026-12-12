import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {aidSuccess,medicineChance,rescuePlan,resolveRescue} from '../src/shared/rescue';
import {deathSaveCheck} from '../src/shared/deathSaveCheck';
import type {Combatant} from '../src/shared/types';

function setup(){
  const c=campaignFixture(),[a,b]=c.characters;
  a.hp=8;a.activeConditionIds=[];
  b.hp=0;b.activeConditionIds=['cond-inconsciente'];b.deathSaves={successes:1,failures:2};
  const m=c.maps.find(x=>x.id===c.activeMapId)!;
  m.terrainCells={};m.wallMeta={};m.gmMarkers=[];
  m.tokens=[a,b].map((h,i)=>tokenFixture('t'+i,{x:2+i,type:'character',referenceId:h.id,hp:h.hp,activeConditionIds:h.activeConditionIds}));
  c.combat={active:true,currentTurnIndex:0,round:1,combatants:m.tokens.map(t=>({...t,tokenId:t.id,actionAvailable:true,
    actionsRemaining:1,bonusActionAvailable:true,reactionAvailable:true,initiative:10,effects:[],speedMeters:9,remainingMoveMeters:9} as Combatant))};
  const plan=rescuePlan(c,a.id,b.id,'player')!;
  assert.ok(plan);
  return {a,b,c,m,plan};
}

test('Socorro respeita sucesso natural, falha natural e extremos da chance',()=>{
  assert.equal(medicineChance(1),60);
  assert.equal(medicineChance(-22),5);
  assert.equal(medicineChance(18),95);
  assert.equal(aidSuccess(1,20),false);
  assert.equal(aidSuccess(20,-20),true);
});

test('Sucesso de Medicina reanima ficha, mapa e iniciativa uma única vez',()=>{
  const {c,plan}=setup();
  const {campaign:n}=resolveRescue(c,plan,'player','rescue1',20)!;
  assert.equal(n.characters[1].hp,1);
  assert.equal(n.characters[1].deathSaves.failures,0);
  assert.equal(n.maps.find(m=>m.id===c.activeMapId)!.tokens[1].hp,1);
  assert.equal(n.combat.combatants[1].revivedLostActionPending,true);
  assert.equal(n.combat.combatants[0].actionsRemaining,0);
  assert.equal(resolveRescue(n,plan,'gm','late',20),undefined);
  assert.equal(n.combatLog?.at(-1)?.recovery?.characterId,c.characters[1].id);
});

test('Falha conserva as marcas, invalida o d20 antigo e não cobra duas vezes mesmo com ação extra',()=>{
  const {c,plan,b}=setup();
  c.combat.combatants[0].actionsRemaining=2;
  const old=deathSaveCheck(c,b).key;
  const {campaign:n}=resolveRescue(c,plan,'player','rescue2',1)!;
  assert.equal(n.characters[1].deathSaves.failures,2);
  assert.equal(n.characters[1].deathSaves.assistedBy,c.characters[0].name);
  assert.notEqual(deathSaveCheck(n,n.characters[1]).key,old);
  assert.equal(n.combat.combatants[0].actionsRemaining,1);
  assert.equal(resolveRescue(n,plan,'gm','late',20),undefined);
});

test('A mudança do alvo ou da economia invalida o socorro sem alterar a ficha',()=>{
  const {c,plan,b,m}=setup();
  const attempt=()=>resolveRescue(c,plan,'player','invalid',20);
  m.tokens[1].x=8;assert.equal(attempt(),undefined);
  m.tokens[1].x=3;b.deathSaves.stabilized=true;assert.equal(attempt(),undefined);
  b.deathSaves.stabilized=false;m.tokens[1].isHidden=true;assert.equal(attempt(),undefined);
  m.tokens[1].isHidden=false;c.combat.combatants[0].actionsRemaining=0;assert.equal(attempt(),undefined);
  assert.equal(b.hp,0);
});
