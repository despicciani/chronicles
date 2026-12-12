import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import {deathRoll,deathSaveCheck,resolveFate} from '../src/shared/deathSaveCheck';
import type {Combatant} from '../src/shared/types';

test('A previsão para cada face segue os dois modos da mesa e os limites do d20',()=>{
  for(const stabilize of [true,false]){
    for(let n=1;n<=20;n++){
      const result=resolveFate({successes:2,failures:2},n,stabilize);
      assert.equal(result.outcome,n<10?'dead':n===20||!stabilize?'revived':'stable');
      assert.equal(result.failures,n<10?3:0);
    }
  }
  assert.deepEqual(resolveFate({successes:1,failures:0},1,true),{successes:1,failures:2,outcome:'double'});
  assert.equal(resolveFate({successes:0,failures:1},1,false).outcome,'dead');
});

test('Ajuda exige dois dados válidos, desempata uma vez e nunca usa o 1 descartado',()=>{
  const c=campaignFixture(),h=c.characters[0];
  h.hp=0;h.deathSaves={successes:0,failures:2,assistedBy:'Lyra'};
  for(const dice of [[10],[0,11],[2,21],[9.5,10],[1,2,3]])assert.equal(deathRoll(c,h,'player',dice),undefined);
  const result=deathRoll(c,h,'player',[1,15])!;
  assert.equal(result.log.total,15);
  assert.equal(result.deathSaves.successes,1);
  assert.equal(result.deathSaves.failures,2);
  assert.equal(result.deathSaves.assistedBy,undefined);
  const tied=deathRoll(c,h,'gm',[20,20])!;
  assert.equal(tied.hp,1);
  assert.equal(tied.log.rolledDice?.filter(d=>!d.discarded).length,1);
  h.deathSaves.assistedBy=undefined;
  assert.equal(deathRoll(c,h,'gm',[1,20]),undefined);
});

test('Gastar ação e fazer o teste de morte são estados distintos, inclusive para o mestre',()=>{
  const c=campaignFixture(),h=c.characters[0];
  h.hp=0;h.deathSaves={successes:0,failures:1};
  const actor={id:'a',referenceId:h.id,type:'character',actionAvailable:false,actionsRemaining:0} as Combatant;
  c.combat={...c.combat,active:true,currentTurnIndex:0,combatants:[actor,{...actor,id:'b',referenceId:'b'}]};
  const open=deathSaveCheck(c,h);
  assert.equal(open.blocked,undefined);
  actor.deathSaveRolledThisTurn=true;
  assert.ok(deathSaveCheck(c,h,true).blocked);
  assert.notEqual(deathSaveCheck(c,h).key,open.key);
  actor.deathSaveRolledThisTurn=false;
  c.combat.currentTurnIndex=1;
  assert.ok(deathSaveCheck(c,h).blocked);
  assert.equal(deathSaveCheck(c,h,true).blocked,undefined);
  h.deathSaves.stabilized=true;
  assert.ok(deathSaveCheck(c,h,true).blocked);
});
