import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { switchCombatMap } from '../src/shared/mapCombat';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctVitality,previewVitality } from '../src/shared/vitalityCorrection';
import { campaignFixture, tokenFixture } from './fixtures';
import type { CombatLogEntry } from '../src/shared/types';

function scenario(category: 'damage' | 'heal') {
  const state = campaignFixture();
  const target = tokenFixture('target', { hp: 3, referenceId: 'shared-definition' });
  state.maps[0].tokens = [target, { ...target, id: 'other' }];
  const event: CombatLogEntry = {
    id: 'event', timestamp: '', category, actorKind: 'monster', actorName: 'Alvo', summary: 'original',
    vitality: { tokenId: target.id, revision: 0, affinity: 'normal', hpBefore: 8, maxHpBefore: 10,
      tempBefore: 0, amount: 6, hpApplied: category === 'heal' ? 2 : -6, tempApplied: 0 },
  };
  state.combatLog = [event, { ...event, id: 'later', vitality: undefined }];
  return state;
}

test('corrects an old hit by difference, keeps subsequent entries and rejects a stale correction', () => {
  const state = scenario('damage');
  const next = correctVitality(state, 'event', 0, 4);
  assert.deepEqual(next.maps[0].tokens.map(t => t.hp), [5, 3]);
  assert.deepEqual(next.combat, state.combat);
  assert.equal(next.combatLog![1], state.combatLog![1]);
  assert.equal(next.combatLog![0].summary, 'original');
  assert.equal(next.combatLog![2].correctionOf, 'event');
  assert.throws(() => correctVitality(next, 'event', 0, 1));
  assert.equal(correctVitality(next, 'event', 1, 5).maps[0].tokens[0].hp, 4);
});

test('correcting overhealing charges only the healing originally received', () => {
  const state = scenario('heal');
  assert.equal(correctVitality(state, 'event', 0, 0).maps[0].tokens[0].hp, 1);
});

test('uses the original resistance and temporary HP before adjusting current resources', () => {
  const state = scenario('damage');
  const hero = state.characters[0];
  hero.hp = 3;
  hero.tempHp = 0;
  Object.assign(state.combatLog![0].vitality!, { characterId: hero.id, amount: 12,
    affinity: 'resistant', tempBefore: 4, hpApplied: -2, tempApplied: -4 });
  const next = correctVitality(state, 'event', 0, 6);
  assert.equal(next.characters[0].hp, 5);
  assert.equal(next.characters[0].tempHp, 1);
});

test('old monster damage corrections survive pausing and resuming its encounter', () => {
  const state = scenario('damage');
  const first = state.activeMapId;
  state.combat = {...state.combat, active:true, combatants:buildCombatInitiative(state, undefined)!.combatants};
  const away = switchCombatMap(state, {...state, activeMapId:state.maps.find(m=>m.id!==first)!.id});
  const corrected = correctVitality(away,'event',0,4);
  const resumed = switchCombatMap(corrected,{...corrected,activeMapId:first});
  assert.equal(resumed.combat.combatants.find(c=>c.tokenId==='target')?.hp,5);
  assert.equal(resumed.combat.combatants.find(c=>c.tokenId==='other')?.hp,3);
});

test('correcting an earlier hit respects a later death and clears death saves for a living hero who wakes', () => {
  for (const dead of [true,false]) {
    const state = scenario('damage');
    const hero = state.characters[0];
    Object.assign(hero,{hp:0,deathSaves:{successes:1,failures:dead?3:1,dead},activeConditionIds:['cond-inconsciente']});
    Object.assign(state.combatLog![0].vitality!,{ characterId:hero.id,hpBefore:8,amount:8,hpApplied:-8 });
    const next = correctVitality(state,'event',0,3);
    const result = next.characters[0];
    assert.equal(result.hp,dead?0:5);
    assert.equal(result.deathSaves.failures,dead?3:0);
    assert.equal(result.activeConditionIds.includes('cond-inconsciente'),dead);
    assert.equal(next.combatLog![1],state.combatLog![1]);
  }
});

import {impactMap,recordedImpact} from '../src/shared/impactTarget';
import {impactInitiative} from '../src/shared/impactInitiative';

test('manual damage is bound to the original miniature, even when another map uses its id',()=>{
  const state=scenario('damage');
  const origin=state.maps[0],target=origin.tokens[0];
  state.maps[1].tokens=[tokenFixture(target.id,{hp:9})];
  state.activeMapId=state.maps[1].id;
  const roll:typeof state.rollLog[number]={id:'hit',title:'Ataque',total:18,formula:'1d20',individualRolls:[],
    timestamp:'12:00',rollerName:'Lua',rollerRole:'gm',details:'',isSecret:false,
    targetTokenId:target.id,damageType:'Fogo',damageTotal:7,hitStatus:'hit'};
  state.rollLog=[roll];
  const impact=(amount=7)=>recordedImpact(state,roll.id,target.id,amount,false);
  assert.equal(impact(),undefined);
  roll.impactOrigin={mapId:origin.id,type:target.type,referenceId:target.referenceId};
  assert.deepEqual(impact(),{mapId:origin.id,damageType:'Fogo'});
  assert.deepEqual(impact(3),impact());
  assert.equal(impact(4),undefined);
  assert.equal(recordedImpact(state,roll.id,target.id,7,true),undefined);
  target.referenceId='replacement';
  assert.equal(impact(),undefined);
  origin.tokens=[];
  assert.equal(impact(),undefined);
});

test('ambiguous old history and missing origins do not modify a copied creature',()=>{
  const state=scenario('damage');
  const record=state.combatLog![0].vitality!;
  state.maps[1].tokens=[tokenFixture('target',{hp:9})];
  assert.throws(()=>correctVitality(state,'event',0,4),/mais de um alvo/);
  record.mapId='removed';
  assert.equal(impactMap(state,'target',record.mapId),undefined);
  assert.throws(()=>correctVitality(state,'event',0,4),/original/);
  record.mapId=state.maps[0].id;
  const corrected=correctVitality(state,'event',0,4);
  assert.deepEqual(corrected.maps.slice(0,2).map(m=>m.tokens[0].hp),[5,9]);
  assert.equal(corrected.combatLog![0].vitality?.mapId,record.mapId);
});

test('a delayed effect changes only the paused combat of its origin',()=>{
  const state=scenario('damage');
  const combatants=buildCombatInitiative(state,undefined)!.combatants;
  state.combat={active:true,combatants,currentTurnIndex:0,round:2};
  const mapId=state.maps[1].id;
  state.pausedMapCombats={[mapId]:structuredClone(state.combat)};
  const next={...state,...impactInitiative(state,{mapId,tokenId:'target',delta:-1,revive:false,
    condition:state.compendium.conditions[0],duration:4})};
  assert.equal(next.combat,state.combat);
  const updated=next.pausedMapCombats![mapId].combatants.find(c=>c.tokenId==='target')!;
  assert.equal(updated.hp,2);
  assert.equal(updated.effects[0].remainingRounds,4);
});

test('linked hero corrections ignore monsters sharing a token ID',()=>{
  const state=scenario('damage');
  const hero=state.characters[0];
  hero.hp=3;
  const linked=tokenFixture('target',{hp:3,type:'character',referenceId:hero.id});
  state.maps[0].tokens=[linked];
  state.maps[1].tokens=[tokenFixture('target',{hp:9}),{...linked,id:'alias'}];
  Object.assign(state.combatLog![0].vitality!,{characterId:hero.id,mapId:state.maps[0].id});
  const corrected=correctVitality(state,'event',0,4);
  assert.equal(corrected.characters[0].hp,5);
  assert.deepEqual(corrected.maps[1].tokens.map(t=>t.hp),[9,5]);
});

test('correction preview is pure and server refuses stale HP or changed target',()=>{
  const state=scenario('damage');
  const before=structuredClone(state);
  const preview=previewVitality(state,'event',0,4);
  assert.deepEqual(state,before);
  assert.equal(preview.currentHp,3);
  assert.equal(preview.hp,5);
  state.maps[0].tokens[0].hp=2;
  assert.throws(()=>correctVitality(state,'event',0,4,preview.stamp),/mudaram/);
  const revised=previewVitality(state,'event',0,4);
  const after=correctVitality(state,'event',0,4,revised.stamp);
  assert.equal(after.maps[0].tokens[0].hp,revised.hp);
  assert.equal(revised.hp,4);
  assert.throws(()=>correctVitality(after,'event',0,1,revised.stamp),/corrigido/);
});

test('preview handles healing to the cap, temporary HP, unconsciousness and waking',()=>{
  const heal=scenario('heal');
  assert.equal(previewVitality(heal,'event',0,99).hpChange,0);
  assert.equal(previewVitality(heal,'event',0,0).hp,1);
  const state=scenario('damage');
  state.maps[0].tokens[0].hp=2;
  const plan=previewVitality(state,'event',0,10);
  assert.ok(plan.downed);
  assert.equal(plan.hp,0);
  const down=correctVitality(state,'event',0,10,plan.stamp);
  const waking=previewVitality(down,'event',1,6);
  assert.ok(waking.waking);
  assert.equal(waking.hp,2);
  const hero=state.characters[0];
  Object.assign(state.combatLog![0].vitality!,{characterId:hero.id,affinity:'resistant',tempBefore:4,tempApplied:-4,hpApplied:-2,amount:12});
  const reduced=previewVitality(state,'event',0,6);
  assert.equal(reduced.effective,3);
  assert.equal(reduced.tempHp,(hero.tempHp??0)+1);
  hero.tempHp=(hero.tempHp??0)+5;
  assert.throws(()=>correctVitality(state,'event',0,6,reduced.stamp),/mudaram/);
});
