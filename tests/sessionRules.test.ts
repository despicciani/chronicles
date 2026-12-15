import {getAbilityUsesRemaining,decrementAbilityUse} from '../src/shared/abilityResources';
import {abilityRollPlan} from '../src/shared/abilityRollPlan';
import {attackDiceFormula} from '../src/shared/rulesEngine';
import { duelUnavailable } from '../src/shared/duelAvailability';
import { mergeSheetChanges, describeSheetChanges } from '../src/shared/sheetPatch';
import { correctVitality } from '../src/shared/vitalityCorrection';
import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { addLateCombatants } from '../src/shared/lateCombatants';
import { passesRequestedCheck } from '../src/shared/skillChallenge';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { questPreview, applyXp, availableAttributePoints, completeQuest, levelAttributeBalance } from '../src/shared/partyRewards';
import { legendaryPreview, findShield, grantsShield, legendaryAdjustment, resolveLegendaryResistance, legendarySaveSnapshot, tacticalSaveDice, waitsForInspiration } from '../src/shared/tacticalSaves';
import { computeCharacterStats, getXpThresholds, resolveDamageWithAffinities } from '../src/shared/rulesEngine';
import type { TacticalSavePrompt } from '../src/shared/types';
import { campaignFixture, tokenFixture } from './fixtures';

test('a boss refunds only the original damage difference, also after healing or overkill', () => {
  for (const [hp, expected] of [[23,29],[34,40]]) {
    const camp = campaignFixture();
    const tok = tokenFixture('boss', {hp, maxHp:50, isBoss:true, legendaryResistancesRemaining:2});
    camp.maps[0].tokens = [tok];
    const prompt: TacticalSavePrompt = {id:'s', kind:'aoe', title:'Teste', saveSkillId:'reflexos', saveLabel:'Reflexos', dc:14,
      halfOnSuccess:true, rolledRawDamage:12, targets:[{tokenId:tok.id, name:'Chefe', type:'monster', color:'red',
        status:'failed', applied:true, hpBeforeSave:40, damageToApply:12}]};
    const result = resolveLegendaryResistance(camp, prompt, tok.id)!;
    assert.equal(result.state.maps[0].tokens[0].hp, expected);
    assert.equal(result.state.maps[0].tokens[0].legendaryResistancesRemaining, 1);
    assert.equal(resolveLegendaryResistance(result.state, result.prompt, tok.id), undefined);
  }
  assert.deepEqual(legendaryAdjustment(4, 3, 12, 6), {hp:1, temp:0});
  assert.deepEqual(legendaryAdjustment(12, 9, 12, 6), {hp:3, temp:3});
});

test('inspiration preserves the choice only on failed saves with a point available', () => {
  const hero = campaignFixture().characters[0];
  hero.inspirationPoints = 1;
  assert.equal(waitsForInspiration(false, hero), true);
  assert.equal(waitsForInspiration(true, hero), false);
  hero.inspirationPoints = 0;
  assert.equal(waitsForInspiration(false, hero), false);
});

test('tactical saves use the sheet dice with targeted and global bonuses each applied once', () => {
  const camp = campaignFixture(), hero = camp.characters[0];
  const skill = camp.compendium.skills.find(s => s.isSavingThrow)!;
  camp.compendium.conditions.push({id:'bonus', name:'Teste', description:'', color:'red', icon:'+', modifiers:[
    {target:'skill',targetId:skill.id,diceBonus:'1d4',value:0,label:'Perícia'},
    {target:'save',diceBonus:'1d6',value:0,label:'Global'}]});
  hero.activeConditionIds = ['bonus'];
  const stats = computeCharacterStats(hero,camp);
  assert.deepEqual(tacticalSaveDice(stats, skill.id).sort(), ['1d4','1d6']);
  assert.deepEqual(tacticalSaveDice(stats, 'sem-pericia'), ['1d6']);
});

test('shield reactions require configured mechanics and can be renamed or explicitly disabled', () => {
  const camp = campaignFixture(), hero = camp.characters[0];
  const shield = camp.compendium.abilities.find(a => a.id === 'mag-escudo-arcano')!;
  const thorns = {...shield, id:'espinhos', name:'Escudo de Espinhos', applyConditionId:undefined};
  hero.mp = 100;
  hero.knownAbilityIds = [thorns.id];
  camp.compendium.abilities.push(thorns);
  assert.equal(findShield(hero,camp), undefined);
  shield.name = 'Proteção de Azar';
  assert.equal(grantsShield(shield), true);
  hero.knownAbilityIds.push(shield.id);
  assert.equal(findShield(hero,camp)?.id, shield.id);
  shield.arcaneShieldReaction = false;
  assert.equal(findShield(hero,camp), undefined);
  thorns.arcaneShieldReaction = true;
  assert.equal(findShield(hero,camp)?.id, thorns.id);
});

test('quest delivery gives XP and gold once to standing and downed heroes, excluding both forms of death', () => {
  const camp = campaignFixture(), base = camp.characters[0];
  camp.characters = [0,1,2,3].map(i => ({...base,id:String(i),hp:i===0?10:0,xp:0,gold:0,
    deathSaves:{successes:0,failures:i===3?3:0,dead:i===2}}));
  camp.questLog = [{id:'q',title:'Entrega',category:'principal',status:'active',description:'',objectives:[],createdAt:'',rewardXp:50,rewardGold:7}];
  const next = completeQuest(camp, 'q');
  assert.deepEqual(next.characters.map(c => [c.xp,c.gold]), [[50,7],[50,7],[0,0],[0,0]]);
  assert.equal(completeQuest(next, 'q'), next);
});

test('automatic level ups preserve legacy unspent points and respect an explicit zero', () => {
  const camp = campaignFixture(), hero = camp.characters[0];
  hero.level=3; hero.xp=0; hero.unspentAttributePoints=undefined;
  camp.settings.attributePointBudget=15;
  hero.attributes=Object.fromEntries(camp.compendium.attributes.map(a=>[a.id,12]));
  const initial = availableAttributePoints(hero,camp);
  assert.equal(initial,3);
  const threshold=getXpThresholds(camp.settings.xpThresholds)[3];
  const award=()=>applyXp(camp,new Set([hero.id]),threshold).state.characters[0];
  assert.equal(award().unspentAttributePoints,5);
  hero.unspentAttributePoints=0;
  assert.equal(award().unspentAttributePoints,2);
});

test('requested checks use the actual DC and preserve the distinct challenge rules', () => {
  assert.equal(passesRequestedCheck(15,12,10),false);
  assert.equal(passesRequestedCheck(15,15,10),true);
  assert.equal(passesRequestedCheck(25,20,20),true);
  assert.equal(passesRequestedCheck(15,20,1),false);
  assert.equal(passesRequestedCheck(25,20,20,'bridge'),false);
});

test('initial and late initiative use the sheet even for immobile heroes and customized NPCs', () => {
  const camp = campaignFixture(), hero=camp.characters[0];
  hero.speedOverride=0;
  camp.npcs=[{...camp.npcs[0],id:'npc',initiativeBonus:6,speed:12}];
  const tokens=[tokenFixture('h',{type:'character',referenceId:hero.id}),tokenFixture('n',{type:'npc',referenceId:'npc'})];
  const map=camp.maps.find(m=>m.id===camp.activeMapId)!;
  map.tokens=[];
  camp.combat={active:true,combatants:[],currentTurnIndex:0,round:1};
  const filled={...camp,maps:camp.maps.map(m=>m===map ? {...m,tokens} : m)};
  for (const list of [buildCombatInitiative(filled,undefined,()=>.5)!.combatants,addLateCombatants(camp,filled,()=>.5).next.combat.combatants]) {
    assert.equal(list.find(c=>c.tokenId==='h')!.remainingMoveMeters,0);
    assert.equal(list.find(c=>c.tokenId==='n')!.initiative,17);
    assert.equal(list.find(c=>c.tokenId==='n')!.remainingMoveMeters,12);
  }
});

test('legendary resistance undoes only the condition from the failed save and preserves its previous duration', () => {
  for(const hadCondition of [false,true]) {
    const camp=campaignFixture(), map=camp.maps[0], condition='cond-caido';
    const boss=tokenFixture('boss',{isBoss:true,legendaryResistancesRemaining:1,activeConditionIds:hadCondition?[condition]:[]});
    map.tokens=[boss];
    const cb=buildCombatInitiative(camp,undefined)!.combatants[0];
    const old={id:'old',conditionId:condition,label:'Caído',remainingRounds:2};
    cb.effects=hadCondition?[old]:[];
    camp.combat={active:true,combatants:[cb],currentTurnIndex:0,round:1};
    const before=legendarySaveSnapshot(camp,boss);
    const prompt:TacticalSavePrompt={id:'save',kind:'aoe',title:'Impacto',dc:14,saveSkillId:'reflexos',saveLabel:'Reflexos',applyConditionId:condition,
      targets:[{tokenId:boss.id,name:'Chefe',type:'monster',color:'red',status:'failed',applied:true,damageToApply:0,...before}]};
    boss.activeConditionIds=[condition];
    cb.effects=[{...old,id:'new',remainingRounds:5,sourceEventId:prompt.id}];
    const resisted=resolveLegendaryResistance(camp,prompt,boss.id)!.state;
    assert.deepEqual(resisted.maps[0].tokens[0].activeConditionIds,hadCondition?[condition]:[]);
    assert.deepEqual(resisted.combat.combatants[0].effects,hadCondition?[old]:[]);
  }
});

test('reducing a level only regrants points that were still unspent', () => {
  for (const left of [0, 1, 2]) {
    const camp = campaignFixture();
    const hero = camp.characters[0];
    Object.assign(hero, { level: 4, xp: 2700, unspentAttributePoints: left });
    Object.assign(hero, levelAttributeBalance(hero, camp, -2), { level: 3, xp: 900 });
    const result = applyXp(camp, new Set([hero.id]), 1800).state.characters[0];
    assert.equal(result.level, 4);
    assert.equal(result.unspentAttributePoints, left);
    assert.equal(result.prepaidAttributePoints, 0);
  }
});

test('a completed quest with no eligible heroes can pay exactly once later', () => {
  const camp = campaignFixture();
  camp.characters = camp.characters.map(c => ({ ...c, hp: 0, xp: 0, gold: 0, deathSaves: { dead:true, successes:0, failures:3 } }));
  camp.questLog = [{id:'q',title:'Entrega',category:'principal',status:'active',description:'',objectives:[],createdAt:'',rewardXp:50,rewardGold:7}];
  const waiting = completeQuest(camp,'q');
  assert.equal(waiting.questLog![0].status, 'completed');
  assert.equal(waiting.questLog![0].rewardsDelivered, false);
  waiting.characters[0] = {...waiting.characters[0], deathSaves:{successes:0,failures:0}};
  const paid = completeQuest(waiting, 'q');
  assert.equal(paid.characters[0].hp,0);
  assert.deepEqual([paid.characters[0].xp,paid.characters[0].gold],[50,7]);
  assert.equal(completeQuest(paid,'q'),paid);
});

test('compound damage applies affinities per portion and alternatives use one type', () => {
  const target = { immunities: ['Fogo'] };
  assert.equal(resolveDamageWithAffinities(10,'6 Corte + 4 Fogo',target).finalAmount,6);
  assert.equal(resolveDamageWithAffinities(10,'Corte / Fogo',target).finalAmount,5);
  assert.equal(resolveDamageWithAffinities(10,'Fogo ou Corte',target).finalAmount,10);
  assert.equal(resolveDamageWithAffinities(7,'Corte / Fogo',{}).finalAmount,7);
});

test('removing affinities from a standard condition changes damage immediately', () => {
  for (const [id,type] of [['cond-molhado','Gelo'],['cond-furia','Corte']]) {
    const cond = campaignFixture().compendium.conditions.find(c => c.id === id)!;
    const target = {activeConditionIds:[id], compendiumConditions:[{...cond,resistances:[],vulnerabilities:[]}]};
    assert.equal(resolveDamageWithAffinities(10,type,target).finalAmount,10);
  }
});

test('simultaneous training and a stale backpack edit preserve independent grants', () => {
  const c = campaignFixture(), hero = c.characters[0];
  const base = {...hero, gold:10, knownAbilityIds:[], trainedSkillIds:[], inventory:[{id:'stack',itemId:'ammo',equipped:false,quantity:1}]};
  const remote = {...base, gold:17, knownAbilityIds:['b'],trainedSkillIds:['reflexos'],inventory:[{...base.inventory[0],quantity:3}]};
  const edited = {...base, gold:8, knownAbilityIds:['a'],trainedSkillIds:['fortitude'],inventory:[]};
  const [result] = mergeSheetChanges([remote],[edited],describeSheetChanges([base],[edited]),true);
  assert.deepEqual(new Set(result.knownAbilityIds),new Set(['a','b']));
  assert.deepEqual(new Set(result.trainedSkillIds),new Set(['fortitude','reflexos']));
  assert.equal(result.inventory[0].quantity,2);
  assert.equal(result.gold,15);
});

test('duels outside the combat map use their own turn and NPC payment receipt',()=>{
  const c=campaignFixture(),map={...c.maps[0],id:'other',terrainCells:{},wallMeta:{},gmMarkers:[],
    tokens:[tokenFixture('a',{type:'npc',referenceId:'oracle',x:1}),tokenFixture('b',{x:2})]};
  c.maps.push(map);
  c.combat.active=true;
  const duel={phase:'ready-attack',rawAttackFormula:'1d20',cost:{mapId:'other',openedTurn:'idle'},
    attackerTokenId:'a',defenderTokenId:'b',range:'18m',actionTitle:'Estilhaço',costMp:3} as Parameters<typeof duelUnavailable>[1];
  assert.match(duelUnavailable(c,duel)||'',/NPC/);
  assert.equal(duelUnavailable(c,{...duel,npcManaPaid:true}),undefined);
  assert.match(duelUnavailable(c,{...duel,rawAttackFormula:''})||'',/fórmula/);
});

test('an open attack rechecks distance before spending action or mana', () => {
  const c=campaignFixture(), map=c.maps.find(m=>m.id===c.activeMapId)!;
  map.tokens=[tokenFixture('a',{x:1}),tokenFixture('b',{x:2})];
  map.terrainCells={}; map.wallMeta={}; map.gmMarkers=[];
  const d={attackerTokenId:'a',defenderTokenId:'b',range:'Corpo a Corpo (1,5m)',actionTitle:'Espada'} as Parameters<typeof duelUnavailable>[1];
  assert.equal(duelUnavailable(c,d),undefined);
  map.tokens[1].x=15;
  assert.match(duelUnavailable(c,d) || '',/alcance/);
});

test('a corrected hit that downs a caster ends current concentration on caster and target', () => {
  const c=campaignFixture(), [caster,ally]=c.characters;
  caster.hp=4; caster.concentratingSpell='Voo';
  caster.activeTrackedEffects=[{abilityKey:'voo',abilityName:'Voo',conditionId:'cond-voando',targetCharacterIds:[ally.id],targetTokenIds:['ally'],targetNames:[ally.name],isConcentration:true,singleTargetOnly:false}];
  ally.activeConditionIds=['cond-voando'];
  c.combatLog=[{id:'hit',timestamp:'',actorName:caster.name,actorKind:'hero',category:'damage',summary:'6',vitality:{characterId:caster.id,hpBefore:10,maxHpBefore:20,tempBefore:0,amount:6,affinity:'normal',hpApplied:-6,tempApplied:0,revision:0}}];
  const next=correctVitality(c,'hit',0,10);
  assert.equal(next.characters[0].hp,0); assert.equal(next.characters[0].concentratingSpell,null);
  assert.equal(next.characters[1].activeConditionIds.includes('cond-voando'),false);
});

test('compendium preview follows the hero roll and distinguishes fixed bonuses from spaced dice',()=>{
  const {abilities,skills}=campaignFixture().compendium;
  const a={...abilities[0],range:'12m',damageType:'Frio',damageFormula:'2d8',attackFormula:'1 d 20 + @int',
    saveSkillId:skills[0].id,saveDcFormula:'3',applyConditionId:undefined,actionType:'Padrão' as const,isTeleport:false,aoeShape:undefined};
  assert.equal(attackDiceFormula('1 d 20 + @int'),a.attackFormula);
  assert.equal(attackDiceFormula('5'),undefined);
  const plan=abilityRollPlan(a,skills);
  assert.ok(plan.conflict);
  assert.deepEqual(plan.steps.map(s=>s.kind),['attack','damage']);
  const save=abilityRollPlan({...a,attackFormula:''},skills);
  assert.equal(save.steps[0].value,'CD 5');
  assert.equal(abilityRollPlan({...a,attackFormula:'d20 + @bad'},skills).errors.length,1);
  assert.deepEqual(abilityRollPlan({...a,aoeShape:'sphere'},skills).steps.map(s=>s.kind),['area','save','damage']);
  assert.deepEqual(abilityRollPlan({...a,damageType:'Cura'},skills).steps.map(s=>s.kind),['heal']);
  assert.deepEqual(abilityRollPlan({...a,actionType:'Passiva'},skills).steps,[]);
});

test('quest confirmation binds rewards and recipients and keeps its original receipt',()=>{
  const c=campaignFixture();
  c.questLog=[{id:'q',title:'Entrega',category:'principal',status:'active',description:'',objectives:[],createdAt:'',rewardXp:50,rewardGold:7}];
  const stamp=questPreview(c,'q')!.stamp;
  assert.throws(()=>completeQuest({...c,characters:c.characters.slice(1)},'q',stamp),/mudou/);
  assert.throws(()=>completeQuest({...c,questLog:[{...c.questLog![0],rewardGold:8}]},'q',stamp),/mudou/);
  const paid=completeQuest(c,'q',stamp);
  const receipt=paid.questLog![0].delivery!;
  assert.equal(receipt.gold,7);
  assert.throws(()=>completeQuest(paid,'q',stamp),/mudou/);
  const closed=completeQuest({...paid,questLog:[{...paid.questLog![0],status:'active'}]},'q');
  assert.deepEqual(closed.characters,paid.characters);
  assert.equal(closed.questLog![0].delivery,receipt);
});

test('Resistência Lendária considera o dano já corrigido e recusa uma prévia antiga',()=>{
  const c=campaignFixture(),map=c.maps[0];
  const boss=tokenFixture('warden',{hp:10,maxHp:20,isBoss:true,legendaryResistancesRemaining:1});
  map.tokens=[boss];
  const prompt:TacticalSavePrompt={id:'storm',kind:'aoe',mapId:map.id,title:'Tempestade',
    saveSkillId:'reflexos',saveLabel:'Reflexos',dc:16,rolledRawDamage:10,halfOnSuccess:true,
    targets:[{tokenId:boss.id,name:boss.name,type:'monster',color:'red',status:'failed',total:7,
      damageToApply:10,hpBeforeSave:20,applied:true}]};
  c.combatLog=[{id:'hit',actorName:boss.name,actorKind:'monster',timestamp:'',category:'damage',summary:'',
    eventId:'storm',eventTargetId:boss.id,actualDamage:10,vitality:{mapId:map.id,tokenId:boss.id,
      hpBefore:20,maxHpBefore:20,tempBefore:0,tempApplied:0,hpApplied:-10,amount:10,revision:0,affinity:'normal'}}];
  const first=legendaryPreview(c,prompt,boss.id)!;
  const fixed=correctVitality(c,'hit',0,8);
  assert.equal(resolveLegendaryResistance(fixed,prompt,boss.id,first.stamp),undefined);
  const plan=legendaryPreview(fixed,prompt,boss.id)!;
  assert.deepEqual([plan.rem,plan.hp,plan.hpAfter],[1,12,15]);
  const result=resolveLegendaryResistance(fixed,prompt,boss.id,plan.stamp)!;
  assert.equal(result.state.maps[0].tokens[0].hp,15);
  assert.equal(result.state.combatLog![0].vitality!.hpApplied,-5);
  assert.equal(result.prompt.targets[0].legendarySuccess,true);
  assert.equal(resolveLegendaryResistance(result.state,prompt,boss.id,plan.stamp),undefined);
});

import {inspireSave} from '../src/shared/saveInspiration';
test('Inspiração na salvaguarda preserva outros alvos e recusa uma decisão da tentativa anterior',()=>{
  const c=campaignFixture();
  const h=c.characters[0];
  h.inspirationPoints=2;
  const p:TacticalSavePrompt={id:'prova',kind:'aoe',title:'Cinzas',saveSkillId:'fortitude',saveLabel:'Fortitude',dc:16,
    targets:[0,1].map(i=>({tokenId:'t'+i,characterId:c.characters[i].id,name:'Herói',type:'character',color:'',
      status:'failed',total:10,d20:7,damageToApply:5,applied:false}))};
  const first=inspireSave(c,p,'t0',0)!;
  assert.equal(first.campaign.characters[0].inspirationPoints,1);
  assert.equal(first.prompt.targets[1],p.targets[1]);
  assert.equal(inspireSave(first.campaign,first.prompt,'t0',0),undefined);
  const failed={...p,targets:[{...p.targets[0],inspirationHistory:[10],total:8},p.targets[1]]};
  assert.equal(inspireSave(first.campaign,failed,'t0',0),undefined);
  const second=inspireSave(first.campaign,failed,'t0',1)!;
  assert.deepEqual(second.prompt.targets[0].inspirationHistory,[10,8]);
  assert.equal(second.campaign.characters[0].inspirationPoints,0);
  assert.equal(inspireSave(second.campaign,failed,'t0',1),undefined);
  assert.equal(h.inspirationPoints,2);
});

test('mana and Ki edits apply relative to what the editor saw, even on first use',()=>{
  const hero={...campaignFixture().characters[0],mp:6,customResourceValues:undefined};
  const defs=[{id:'ki',name:'Ki',shortName:'Ki',color:'#fff',baseMax:6,perLevel:0,resetOn:'short' as const}];
  const live={...hero,mp:4,customResourceValues:{ki:{current:4,maxOverride:7},stamina:{current:2}}};
  const edit={...hero,mp:5,customResourceValues:{ki:{current:5}}};
  const [result]=mergeSheetChanges([live],[edit],describeSheetChanges([hero],[edit]),false,defs);
  assert.equal(result.mp,3);
  assert.deepEqual(result.customResourceValues,{ki:{current:3,maxOverride:7},stamina:{current:2}});
  assert.equal(live.customResourceValues.ki.current,4);
  assert.equal(edit.customResourceValues.ki.current,5);
});

test('concurrent recharge stays within the new Ki limit and a debit never creates negative mana',()=>{
  const hero={...campaignFixture().characters[0],mp:6,customResourceValues:{ki:{current:2}}};
  const defs=[{id:'ki',name:'Ki',shortName:'Ki',color:'#fff',baseMax:6,perLevel:0,resetOn:'short' as const}];
  const live={...hero,mp:1,customResourceValues:{ki:{current:4}}};
  const edit={...hero,mp:2,customResourceValues:{ki:{current:5,maxOverride:5}}};
  const [result]=mergeSheetChanges([live],[edit],describeSheetChanges([hero],[edit]),false,defs);
  assert.equal(result.mp,0);
  assert.deepEqual(result.customResourceValues?.ki,{current:5,maxOverride:5});
});

test('spent copies stay spent on delayed stack edits, including the last charge',()=>{
  const item={id:'stack',itemId:'flask',quantity:3,equipped:false,chargesRemaining:1};
  const base={...campaignFixture().characters[0],inventory:[item]};
  function merge(quantity:number,live:typeof item[]){
    const edit={...base,inventory:[{...item,quantity}]};
    return mergeSheetChanges([{...base,inventory:live}],[edit],describeSheetChanges([base],[edit]))[0].inventory;
  }
  assert.deepEqual(merge(4,[{...item,quantity:2,chargesRemaining:2}]),[{...item,chargesRemaining:2}]);
  assert.deepEqual(merge(2,[{...item,quantity:1}]),[]);
  assert.deepEqual(merge(3,[]),[]);
  assert.deepEqual(merge(4,[]),[{id:'stack',itemId:'flask',quantity:1,equipped:false}]);
});

test('lowering an ability limit caps both display and spending without refilling exhausted uses',()=>{
  const hero={...campaignFixture().characters[0],abilityUsesRemaining:{bolt:5}};
  const ability={id:'bolt',maxUsesPerRest:1};
  assert.equal(getAbilityUsesRemaining(hero,ability),1);
  const spent={...hero,abilityUsesRemaining:decrementAbilityUse(hero,ability)};
  assert.equal(getAbilityUsesRemaining(spent,ability),0);
  assert.equal(getAbilityUsesRemaining(hero,{id:'bolt'}),null);
});
