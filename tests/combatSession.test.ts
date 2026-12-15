import {creatureStatPlan,editCreatureStat} from '../src/shared/creatureVitals';
import {turnTicks,tickReceipt} from '../src/shared/turnTicks';
import {endTurnTests,conditionInstance,clearSavedCondition} from '../src/shared/endTurnTests';
import {closingEffects,closeEncounter} from '../src/shared/combatClosure';
import {advanceTimers,clockRows,setTimer,normalizeTimers,endClockRow} from '../src/shared/effectClock';
import { changeFocus } from '../src/shared/focusChanges';
import { prepareMapArrival } from '../src/shared/mapArrival';
import { revealFogCellsAroundToken } from '../src/shared/mapLighting';
import {creatureAbility} from '../src/shared/npcMana';
import { castAreaSize, buildMonsterAttackFromAbility, buildPendingAttackFromMonsterAttack, getCastAreaTargets, getTokensInsideTemplate } from '../src/shared/rulesEngine';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expireTokenConditions } from '../src/shared/flight';
import {describeMapChanges,mergeMapChanges} from '../src/shared/mapPatch';
import { mergeCombatEdit, mergePausedCombats, combatOnMap, preserveNewCombatants, switchCombatMap } from '../src/shared/mapCombat';
import { legendaryPreview,settleSaveTarget,trackSaveConditions } from '../src/shared/tacticalSaves';
import { SavePromptQueue, upsertSaveHistory } from '../src/shared/savePromptQueue';
import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { computeCharacterStats, isTokenInsideAoE, resolveViewedMapId, syncCampaignDerivedCharacterStats } from '../src/shared/rulesEngine';
import type { TacticalSavePrompt, CombatLogEntry } from '../src/shared/types';
import { campaignFixture, tokenFixture } from './fixtures';

test('timed flight lands safely and concentration lasts until the last target loses the condition', () => {
  const camp = campaignFixture();
  const caster = camp.characters[0];
  const id = 'cond-voando';
  const flyer = tokenFixture('a', { hp: 9, elevationMeters: 12, activeConditionIds:[id] });
  camp.maps[0].tokens = [flyer, { ...flyer, id:'b' }];
  caster.concentratingSpell = 'Voo';
  caster.activeTrackedEffects = [{ abilityKey:'voo', abilityName:'Voo', isConcentration:true, conditionId:id,
    targetTokenIds:['a','b'], targetCharacterIds:[], targetNames:['a','b'] }];
  const land = (token: typeof flyer) => expireTokenConditions(token, [id], camp.compendium.conditions);
  const next = structuredClone(camp);
  const landed = next.maps[0].tokens[0] = land(flyer);
  assert.equal(landed.elevationMeters, 0);
  assert.equal(landed.hp, 9);
  assert.deepEqual(landed.activeConditionIds, []);
  const first = syncCampaignDerivedCharacterStats(next, camp);
  assert.equal(first.characters[0].concentratingSpell, 'Voo');
  assert.deepEqual(first.characters[0].activeTrackedEffects?.[0].targetTokenIds, ['b']);
  const last = structuredClone(first);
  last.maps[0].tokens[1] = land(last.maps[0].tokens[1]);
  assert.equal(syncCampaignDerivedCharacterStats(last, first).characters[0].concentratingSpell, null);
  const levitation = { ...camp.compendium.conditions[0], id:'lev', name:'Levitação' };
  assert.equal(expireTokenConditions({ ...flyer, activeConditionIds:[id,'lev'] }, [id], [levitation]).elevationMeters, 12);
});

test('a save commits its original damage once and refuses obsolete inspiration rolls',()=>{
  const p:TacticalSavePrompt={id:'spell',kind:'aoe',title:'Chamas',dc:15,saveLabel:'Reflexos',saveSkillId:'reflexos',
    rolledRawDamage:7,halfOnSuccess:true,targets:[{type:'character',tokenId:'a',characterId:'hero',name:'A',color:'#fff',
      status:'pending',damageToApply:7}]};
  const [t]=p.targets;
  const die={...t,d20:1,total:18,damageToApply:2,status:'passed' as const,applied:true};
  assert.equal(settleSaveTarget(p,t,die,false,false),undefined);
  assert.equal(settleSaveTarget(p,t,{...die,tokenId:'b'},true,false),undefined);
  const held=settleSaveTarget(p,t,die,true,true)!;
  assert.deepEqual([held.status,held.applied,held.damageToApply],['failed',false,7]);
  assert.equal(settleSaveTarget(p,held,die,false,true),undefined);
  const accepted=settleSaveTarget(p,held,die,true,true)!;
  assert.deepEqual([accepted.status,accepted.applied,accepted.damageToApply],['failed',true,7]);
  assert.equal(settleSaveTarget(p,accepted,die,true,true),undefined);
  const next={...t,inspirationHistory:[18]};
  assert.equal(settleSaveTarget(p,next,die,true,false),undefined);
  const success=settleSaveTarget(p,next,{...die,d20:20,total:10,inspirationHistory:[18]},true,false)!;
  assert.deepEqual([success.status,success.applied,success.damageToApply],['passed',true,3]);
});

test('tracked area conditions retain earlier targets and skip unresolved saves',()=>{
  const c=campaignFixture();
  const p:TacticalSavePrompt={id:'spell',kind:'aoe',title:'Bruma',dc:15,saveLabel:'Vontade',saveSkillId:'vontade',
    requiresConcentration:true,casterCharacterId:c.characters[0].id,applyConditionId:'cond-cego',
    targets:['a','b','c'].map(id=>({type:'character',tokenId:id,characterId:'hero-'+id,name:id,color:'#fff',
      status:'failed',applied:id!=='b',damageToApply:0}))};
  const state=trackSaveConditions(trackSaveConditions(c,p,p.targets.slice(0,2)),p,p.targets.slice(1));
  const effect=state.characters[0].activeTrackedEffects?.find(e=>e.abilityKey==='bruma');
  assert.deepEqual(effect?.targetTokenIds,['a','c']);
  assert.deepEqual(effect?.targetCharacterIds,['hero-a','hero-c']);
});

test('area queue preserves resolved results and movement, drops replaced targets and releases concentration',()=>{
  const c=campaignFixture(), map=c.maps[0];
  const q=new SavePromptQueue();
  map.tokens=['a','b','c'].map(id=>tokenFixture(id,{referenceId:'ref-'+id}));
  const area:TacticalSavePrompt={id:'cast',mapId:map.id,kind:'aoe',title:'Fogo',saveLabel:'DES',saveSkillId:'des',dc:16,
    targets:map.tokens.map(t=>({tokenId:t.id,name:t.name,type:'monster',color:t.color,
      originalReferenceId:t.referenceId,status:'pending',damageToApply:7}))};
  q.update(area);
  q.update({...area,id:'trap',kind:'trap',targets:[area.targets[2]]});
  q.update({...area,id:'focus',kind:'concentration',targets:[area.targets[0]]});
  map.tokens[0].x+=5;
  assert.equal(q.reconcile(c,()=>assert.fail()),false);
  map.tokens[1].referenceId='new';
  map.tokens.pop();
  const removed:string[][]=[];
  q.reconcile(c,(_,ids)=>removed.push(ids));
  assert.deepEqual(removed,[['b','c'],['c']]);
  assert.equal(q.acceptsImpact(c,'cast','a',map.id),true);
  assert.equal(q.acceptsImpact(c,'cast','a','another'),false);
  assert.equal(q.acceptsImpact(c,'cast','b',map.id),false);
  q.update(area);
  assert.deepEqual(q.current?.targets.map(t=>t.tokenId),['a']);
  let completed:CombatLogEntry|undefined;
  q.update({...area,targets:[{...area.targets[0],status:'failed',applied:true}]},{},row=>completed=row);
  assert.equal(completed?.saveResults?.length,1);
  assert.equal(q.current?.id,'focus');
  q.update({...area,id:'trap',kind:'trap'});
  assert.equal(q.update(null,{previousId:'focus'}),null);
});

test('retiring a concentration check is scoped to its caster and cannot reopen on a delayed roll',()=>{
  const c=campaignFixture();
  const hero=c.characters[0];
  hero.concentratingSpell='Voo';
  c.characters.push({...hero,id:'second'});
  const make=(id:string,characterId:string):TacticalSavePrompt=>({
    id,kind:'concentration',title:'Concentração: Voo',saveLabel:'Fortitude',saveSkillId:'fortitude',dc:10,
    focusCheck:{spell:'Voo',damage:3,absorbed:0},
    targets:[{characterId,tokenId:'token-'+characterId,name:hero.name,color:'',type:'character',status:'pending',damageToApply:0}]
  });
  const q=new SavePromptQueue();
  const first=make('one',hero.id);
  q.update(first);
  q.update(make('two','second'));
  q.update(make('three',hero.id));
  assert.equal(q.reconcile(c,()=>assert.fail()),false);
  const removed:string[]=[];
  hero.concentratingSpell='Bênção';
  q.reconcile(c,p=>removed.push(p.id));
  assert.deepEqual(removed,['one','three']);
  assert.equal(q.current?.id,'two');
  q.update({...first,targets:[{...first.targets[0],status:'failed',applied:true}]});
  assert.equal(q.update(null,{previousId:'two'}),null);
  q.update(make('four','second'));
  c.characters.find(h=>h.id==='second')!.concentratingSpell=null;
  q.reconcile(c,p=>removed.push(p.id));
  assert.equal(q.current,null);
});

test('two concurrent saves settle independently before queued concentration; stale close cannot erase it', () => {
  const queue = new SavePromptQueue();
  const area: TacticalSavePrompt = { id: 'area', kind: 'aoe', title: 'Fogo', saveSkillId: 'des', saveLabel: 'DES', dc: 15,
    targets: ['a','b'].map(tokenId => ({tokenId, name: tokenId, color: '', type: 'character', status: 'pending', damageToApply: 8})) };
  const concentration = { ...area, id: 'con', kind: 'concentration' as const, targets: area.targets.slice(0,1) };
  const resolve = (id: string) => ({ ...area, targets: area.targets.map(t => t.tokenId === id
    ? { ...t, applied: true, status: 'failed' as const } : t) });
  queue.update(area);
  assert.equal(queue.update(concentration)?.id, 'area');
  assert.equal(queue.update(resolve('a'), {changedTargets:['a']})?.targets[1].status, 'pending');
  const completed: string[] = [];
  assert.equal(queue.update(resolve('b'), {changedTargets:['b']}, entry => {
    completed.push(entry.id);
    assert.deepEqual(entry.saveResults?.map(t => [t.name, t.status, t.applied]), [['a', 'failed', true], ['b', 'failed', true]]);
  })?.id, 'con');
  queue.update(null, {previousId:'area'}, entry => completed.push(entry.id));
  assert.deepEqual(completed, ['save-log-area']);
  queue.update(null, {previousId:'area'});
  assert.equal(queue.update(area)?.id, 'con');
});

test('all four area shapes use the token center even for large tokens', () => {
  for (const shape of ['sphere','cube','line','cone'] as const) {
    assert.equal(isTokenInsideAoE({ x: 1.9, y: 0, size: 2 }, shape, 0, 0, 2, 0), false, shape);
    assert.equal(isTokenInsideAoE({ x: 0, y: -1, size: 2 }, shape, 0, 0, 2, 0), true, shape);
  }
});

test('switching maps pauses and resumes initiative without spending movement', () => {
  const first = campaignFixture();
  first.maps.push({ ...first.maps[0], id: 'other', tokens: [] });
  first.combat = { ...first.combat, active: true, round: 4 };
  const other = switchCombatMap(first, { ...first, activeMapId: 'other' });
  assert.equal(other.combat.active, false);
  assert.equal(combatOnMap(first, 'other').active, false);
  assert.deepEqual(switchCombatMap(other, { ...other, activeMapId: first.activeMapId }).combat, first.combat);
});

test('a stale client patch cannot hide a newly spawned token and its initiative card', () => {
  const camp = campaignFixture();
  camp.maps[0].tokens = [tokenFixture('first'), tokenFixture('late')];
  camp.combat = { active:true, round:1, currentTurnIndex:0, combatants:buildCombatInitiative(camp, undefined)!.combatants };
  const stale = structuredClone(camp);
  stale.maps[0].tokens = [stale.maps[0].tokens[0]];
  stale.combat.combatants = stale.combat.combatants.filter(c => c.tokenId === 'first');
  const next = preserveNewCombatants(camp, stale, {mapId:camp.activeMapId, tokenIds:['first'], combatantIds: stale.combat.combatants.map(c=>c.id)});
  assert.equal(next.maps[0].tokens.length,2);
  assert.equal(next.combat.combatants.length,2);
  assert.equal(next.combat.combatants[next.combat.currentTurnIndex].tokenId,'first');
});

test('legacy stun spends an action immediately; leveling adds just the increase in maxima', () => {
  const camp = campaignFixture();
  const hero = camp.characters[0];
  hero.hp = 2; hero.mp = 1; hero.activeConditionIds = [];
  camp.maps[0].tokens = [tokenFixture('hero', { type:'character', referenceId:hero.id, elevationMeters:6 })];
  camp.combat = {active:true, round:1, currentTurnIndex:0, combatants:buildCombatInitiative(camp, undefined)!.combatants};
  const changed = structuredClone(camp);
  changed.characters[0].activeConditionIds = ['cond-atordoado'];
  const stunned = syncCampaignDerivedCharacterStats(changed, camp);
  assert.equal(stunned.combat.combatants[0].actionsRemaining,0);
  const leveled = structuredClone(camp);
  leveled.characters[0].level++;
  const before = computeCharacterStats(hero,camp);
  const after = computeCharacterStats(leveled.characters[0],leveled);
  const result = syncCampaignDerivedCharacterStats(leveled,camp).characters[0];
  assert.equal(result.hp,hero.hp+after.maxHp-before.maxHp);
  assert.equal(result.mp,hero.mp+after.maxMp-before.maxMp);
});

test('a transferred hero uses the arrival map even with an older copy of its token elsewhere', () => {
  const camp = campaignFixture();
  const hero = camp.characters[0];
  camp.settings.mapViewMode = 'token-map';
  hero.tokenMapId = 'arrival';
  const tok = tokenFixture('hero', { type:'character', referenceId:hero.id });
  camp.maps[0].tokens = [tok];
  camp.maps.push({ ...camp.maps[0], id:'arrival', tokens:[{...tok,id:'arrived'}] });
  assert.equal(resolveViewedMapId(camp,'player',hero.id),'arrival');
  camp.maps.pop();
  assert.equal(resolveViewedMapId(camp,'player',hero.id),camp.maps[0].id);
});

test('the chronicle keeps each cast separate and updates its queued concentration without duplicating targets', () => {
  const queue = new SavePromptQueue();
  let history: CombatLogEntry[] = [];
  const publish = (p: TacticalSavePrompt) => queue.update(p, {}, undefined, row => {
    history = upsertSaveHistory(history, row);
  });
  const area: TacticalSavePrompt = { id:'area-a', kind:'aoe', title:'Chamas', dc:14, saveLabel:'DES', saveSkillId:'des',
    targets:['one','two'].map(tokenId => ({tokenId, name:tokenId, type:'character', color:'', status:'pending', damageToApply:0})) };
  publish(area);
  const focus: TacticalSavePrompt = {...area, id:'focus', parentEventId:area.id, kind:'concentration', targets:[area.targets[0]]};
  publish(focus);
  publish({...area, targets:area.targets.map((t,i) => ({...t, status:i ? 'passed' : 'failed', applied:true, damageToApply:i ? 4 : 8}))});
  publish({...focus, targets:[{...focus.targets[0], status:'failed', applied:false}]});
  assert.equal(history[1].concentrationState, 'pending');
  publish({...focus, targets:[{...focus.targets[0], status:'failed', applied:true}]});
  publish({...area, id:'area-b'});
  assert.equal(history.length,3);
  assert.deepEqual(history[0].saveResults?.map(t => t.status), ['failed','passed']);
  assert.deepEqual([history[1].eventId,history[1].eventTargetId,history[1].concentrationState], ['area-a','one','lost']);
  assert.equal(history[2].eventId, 'area-b');
});

test('a paused encounter drops transferred tokens and survives client/server reconciliation', () => {
  const camp = campaignFixture(), map = camp.maps[0];
  map.tokens = ['departing','staying'].map(id=>tokenFixture(id));
  camp.combat = {active:true, round:4,currentTurnIndex:0,combatants:buildCombatInitiative(camp,undefined)!.combatants};
  const staying = camp.combat.combatants[1].tokenId!;
  camp.maps.push({...map,id:'elsewhere',tokens:[]});
  const away = switchCombatMap(camp,{...camp,activeMapId:'elsewhere'});
  const moved = switchCombatMap(away,{...away,maps:away.maps.map(m=>m.id===map.id ? {...m,tokens:m.tokens.filter(t=>t.id===staying)} : m)});
  const resumed = switchCombatMap(moved,{...moved,activeMapId:map.id});
  assert.deepEqual(resumed.combat.combatants.map(c=>c.tokenId),[staying]);
  assert.equal(resumed.combat.currentTurnIndex,0);
  assert.equal(resumed.combat.round,4);
  assert.deepEqual(switchCombatMap(moved,resumed).combat,resumed.combat);
  const empty = switchCombatMap(moved,{...moved,maps:moved.maps.map(m=>({...m,tokens:[]}))});
  assert.equal(switchCombatMap(empty,{...empty,activeMapId:map.id}).combat.active,false);
});

test('transfer respects fog, hidden lights and rain exactly like walking', () => {
  const camp = campaignFixture();
  const map = {...camp.maps[0],gridWidth:12,gridHeight:12,tokens:[],terrainCells:{},wallMeta:{},gmMarkers:[],
    fogEnabled:true,revealedCells:['0,0'],weather:'rain' as const,weatherEffectsEnabled:true};
  const anchor = {x:6,y:6};
  for (const isHidden of [false,true]) {
    const torch=tokenFixture('torch',{...anchor,lightSource:'torch',isHidden});
    const landed = prepareMapArrival(map,[torch],camp,anchor)!;
    assert.deepEqual(landed.revealedCells,revealFogCellsAroundToken(map,torch,camp.settings.gridSquareMeters,camp));
    assert.ok(!landed.revealedCells.includes('10,6'));
    assert.equal(landed.revealedCells.includes('6,6'),!isHidden);
  }
});

test('a transfer reserves space for the entire party before modifying the map', () => {
  const camp = campaignFixture();
  const map={...camp.maps[0],gridWidth:2,gridHeight:1,gmMarkers:[],terrainCells:{},tokens:[tokenFixture('resident',{x:0,y:0})]};
  assert.equal(prepareMapArrival(map,[tokenFixture('one'),tokenFixture('two')],camp),null);
  assert.equal(prepareMapArrival(map,[tokenFixture('large',{size:2})],camp),null);
  assert.deepEqual(map.tokens.map(t=>t.id),['resident']);
  assert.equal(prepareMapArrival(map,[tokenFixture('one')],camp)!.tokens[1].x,1);
});

test('line templates use the same centers, edges and reach as the spell', () => {
  const camp=campaignFixture();
  const map={...camp.maps[0],terrainCells:{},wallMeta:{},gmMarkers:[],tokens:[
    tokenFixture('on',{x:3,y:0}),tokenFixture('side',{x:2,y:1}),tokenFixture('large',{x:2,y:0,size:3})]};
  const template={id:'beam',label:'Raio',color:'#fff',shape:'line' as const,widthSquares:1,x:0,y:0,radiusSquares:2,angleDeg:0};
  const hit=getCastAreaTargets(map,[],{aoeShape:'line'},.5,.5,4,0);
  assert.deepEqual(hit.map(t=>t.id),['on']);
  assert.deepEqual(getTokensInsideTemplate(map,template),hit);
  const diagonal = tokenFixture('diagonal',{x:2,y:1});
  const oldCast = {...template, id:'aoe-cast-old',widthSquares:undefined,angleDeg:45};
  assert.deepEqual(getTokensInsideTemplate({...map,tokens:[diagonal]},oldCast),[]);
  assert.deepEqual(getTokensInsideTemplate({...map,tokens:[diagonal]},{...oldCast,id:'aoe-manual'}),[diagonal]);
});

test('reused spell templates preserve cast geometry, visibility and caster targeting', () => {
  const map = campaignFixture().maps[0];
  map.terrainCells = {};
  map.gmMarkers = [];
  map.tokens = [tokenFixture('caster', {x:0,y:0}), tokenFixture('inside',{x:1,y:0}),
    tokenFixture('large',{x:2,y:0,size:2}), tokenFixture('secret',{x:1,y:0,isHidden:true})];
  const castSource = { attackerTokenId: 'caster', aoeTargetFilter: 'exclude-caster' as const };
  for (const shape of ['sphere','cone','line','cube'] as const) {
    const template = {id:'spell',label:'test',color:'red',shape,x:0,y:0,angleDeg:0,castSource,
      radiusSquares: shape === 'line' || shape === 'cube' ? 1 : 2, widthSquares:1};
    const expected = getCastAreaTargets(map, [], {...castSource,aoeShape:shape},.5,.5,2,0);
    assert.deepEqual(expected.map(t=>t.id), ['inside']);
    assert.deepEqual(getTokensInsideTemplate(map,template), expected);
  }
});

test('switching focus clears token-only links and paused turns without erasing unrelated effects',()=>{
  const state=campaignFixture();
  const hero=state.characters[0], id='cond-abencoado';
  hero.activeConditionIds=[id];
  hero.concentratingSpell='Bênção';
  hero.activeTrackedEffects=[{abilityKey:'bênção',abilityName:'Bênção',conditionId:id,isConcentration:true,
    targetTokenIds:['caster'],targetCharacterIds:[],targetNames:[hero.name]}];
  state.maps[0].tokens=[tokenFixture('caster',{type:'character',referenceId:hero.id,activeConditionIds:[id]})];
  const {combatants}=buildCombatInitiative(state,undefined)!;
  combatants[0].effects=[{id:'bless',label:'Bênção',conditionId:id,remainingRounds:2},
    {id:'other',label:'Outro',remainingRounds:1}];
  state.pausedMapCombats={cave:{active:true,round:3,currentTurnIndex:0,combatants}};
  const after=changeFocus(state,hero.id,'Luar');
  const paused=after.pausedMapCombats!.cave.combatants[0];
  assert.equal(paused.concentratingSpell,'Luar');
  assert.deepEqual(paused.effects.map(e=>e.id),['other']);
  assert.deepEqual(after.maps[0].tokens[0].activeConditionIds,[]);
  assert.deepEqual(after.characters[0].activeConditionIds,[]);
  assert.deepEqual(hero.activeConditionIds,[id]);
});

test('expiring one of two clocks for the same condition does not end the surviving condition',()=>{
  const first={id:'first',conditionId:'cond-abencoado',remainingRounds:1,label:'Bênção'};
  const second={...first,id:'second',remainingRounds:2};
  const after=advanceTimers([first,second]);
  assert.deepEqual(after.ended,[]);
  assert.deepEqual(after.kept,[{...second,remainingRounds:1}]);
  assert.equal(advanceTimers(after.kept).ended[0].id,second.id);
  assert.equal(second.remainingRounds,2);
});

test('clock keeps initiative ties in upcoming order and refuses edits based on an old duration',()=>{
  const state=campaignFixture();
  state.maps[0].tokens=['a','b'].map(id=>tokenFixture(id,{activeConditionIds:['cond-abencoado']}));
  const {combatants}=buildCombatInitiative(state,undefined)!;
  state.combat={active:true,round:1,currentTurnIndex:0,combatants};
  for(const cb of combatants)cb.effects=[{id:cb.id,label:'Bênção',conditionId:'cond-abencoado',remainingRounds:2}];
  const rows=clockRows(state,combatants);
  assert.equal(rows[0].cb.id,combatants[1].id);
  const edited=setTimer(state,rows[0],3,'new');
  assert.equal(edited.combat.combatants[1].effects[0].remainingRounds,3);
  assert.equal(setTimer(edited,rows[0],1,'old'),edited);
  assert.equal(setTimer(state,rows[0],0,'bad'),state);
  assert.equal(clockRows(state,[combatants[0]]).length,1);
});

test('condition saves use the original encounter even when a second map reuses a token id',()=>{
  const c=campaignFixture();
  const condition='cond-cego';
  const here=c.maps.find(m=>m.id===c.activeMapId)!;
  here.tokens=[tokenFixture('guard',{activeConditionIds:[condition]})];
  const other={...here,id:'paused',tokens:[tokenFixture('guard',{activeConditionIds:[condition]})]};
  c.maps.push(other);
  const combatants=buildCombatInitiative(c,undefined)!.combatants;
  combatants[0].effects=[{id:'effect',conditionId:condition,label:'Cego',remainingRounds:2,sourceEventId:'active'}];
  c.combat={active:true,round:2,currentTurnIndex:0,combatants};
  const paused=structuredClone(c.combat);
  paused.combatants[0].effects[0].sourceEventId='old';
  c.pausedMapCombats={paused};
  const origin=conditionInstance(c,'guard','paused',condition);
  assert.notEqual(origin,conditionInstance(c,'guard',here.id,condition));
  paused.combatants[0].effects[0].remainingRounds=1;
  assert.equal(conditionInstance(c,'guard','paused',condition),origin);
  const result=clearSavedCondition(c,condition,[{tokenId:'guard'}],'paused');
  assert.equal(conditionInstance(result,'guard','paused',condition),undefined);
  assert.equal(result.pausedMapCombats?.paused.combatants[0].effects.length,0);
  assert.deepEqual(result.maps.find(m=>m.id===here.id)!.tokens[0].activeConditionIds,[condition]);
  assert.equal(result.combat.combatants[0].effects[0].sourceEventId,'active');
});

test('a replacement boss cannot spend resistance or receive an old damage refund',()=>{
  const c=campaignFixture(),map=c.maps.find(m=>m.id===c.activeMapId)!;
  const token=tokenFixture('boss',{isBoss:true,legendaryResistancesRemaining:2,referenceId:'old',hp:8,maxHp:20});
  map.tokens=[token];
  const prompt:TacticalSavePrompt={id:'s',kind:'aoe',title:'Fogo',mapId:map.id,saveSkillId:'des',saveLabel:'DES',dc:12,
    rolledRawDamage:8,halfOnSuccess:true,targets:[{tokenId:token.id,originalReferenceId:'old',name:'Chefe',type:'monster',
    color:'',status:'failed',applied:true,damageToApply:8,hpBeforeSave:16}]};
  assert.equal(legendaryPreview(c,prompt,token.id)?.hpAfter,12);
  token.referenceId='new';
  assert.equal(legendaryPreview(c,prompt,token.id),undefined);
});

test('end saves are unique, ordered and a legendary choice holds the next condition',()=>{
  const state=campaignFixture();
  const [a,b]=state.compendium.conditions;
  a.endOfTurnSave={skillId:'fortitude',dc:13};
  b.endOfTurnSave={skillId:'reflexos',dc:16};
  const checks=endTurnTests([a.id,a.id,'unknown',b.id],state.compendium);
  assert.deepEqual(checks.map(c=>c.dc),[13,16]);
  assert.notEqual(checks[0].conditionSeries?.steps[0].id,checks[0].conditionSeries?.steps[1].id);
  const queue=new SavePromptQueue();
  const first:TacticalSavePrompt={...checks[0],kind:'condition-save',id:'a',offerLegendary:true,
    targets:[{tokenId:'boss',name:'Boss',type:'monster',color:'',status:'failed',damageToApply:0,applied:true}]};
  queue.update(first);
  assert.equal(queue.update({...first,...checks[1],id:'b'})?.id,'a');
  assert.equal(queue.update({...first,targets:[{...first.targets[0],status:'passed'}]})?.id,'b');
  assert.equal(queue.update(null,{previousId:'a'})?.id,'b');
});

test('condition ticks run once per phase and display settled changes without leaking another condition',()=>{
  const state=campaignFixture();
  const poison=state.compendium.conditions[0];
  poison.tickEffect={mode:'damage',trigger:'end',damageType:'Veneno',formula:'6'};
  const ids=[poison.id,poison.id,'deleted'];
  assert.deepEqual(turnTicks(state,ids,'start',2),[]);
  const hits=turnTicks(state,ids,'end',2);
  assert.equal(hits.length,1);
  assert.equal(hits[0].amount,6);
  const args=state.compendium.conditions;
  const result=tickReceipt(args,hits[0].source,false,6,0,0,'Imune');
  assert.equal(result?.summary,'não perdeu PV');
  assert.equal(result?.detail,'Imune');
  assert.equal(tickReceipt(args,hits[0].source,true,6,4,0),undefined);
  poison.tickEffect.mode='heal';
  const heal=tickReceipt(args,hits[0].source,true,6,0,0);
  assert.match(heal!.detail,/6 de cura excedente/);
});

test('area centers include the edge but not a grazing token, including rotated casts',()=>{
  const at=(x:number,y:number)=>({x:x-.5,y:y-.5});
  for(const [shape,x,y,angle] of [['sphere',2,0,0],['cube',1,1,0],['line',.5,2,90],['cone',-.52,1,90]] as const){
    assert.ok(isTokenInsideAoE(at(x,y),shape,0,0,2,angle),shape);
    assert.equal(isTokenInsideAoE(at(x+Math.sign(x)*.001,y),shape,0,0,2,angle),false,shape);
  }
  const tiny=castAreaSize({aoeShape:'sphere',aoeSizeMeters:1.5},3);
  assert.equal(tiny.radiusSquares,.25);
  const map={...campaignFixture().maps[0],tokens:[tokenFixture('outside',{x:.4,y:0})]};
  assert.deepEqual(getTokensInsideTemplate(map,{id:'tiny',label:'tiny',color:'red',shape:'sphere',x:0,y:0,angleDeg:0,radiusSquares:.25}),[]);
});

test('linked NPC casts respect revised caster filter even with a stale attack copy',()=>{
  const campaign=campaignFixture();
  const spell={...campaign.compendium.abilities[0],id:'spark',name:'Centelha Final',aoeShape:'sphere' as const,aoeSizeMeters:9,aoeTargetFilter:'all' as const};
  const attack=buildMonsterAttackFromAbility(spell,0);
  campaign.compendium.abilities.push({...spell,aoeTargetFilter:'exclude-caster'});
  const token=tokenFixture('caster',{type:'npc',referenceId:'npc-1'});
  const choice=buildPendingAttackFromMonsterAttack({token,attack,campaign,titlePrefix:'Reação · '});
  const map={...campaign.maps[0],terrainCells:{},gmMarkers:[],tokens:[token,tokenFixture('other',{referenceId:'npc-1'})]};
  assert.deepEqual(getCastAreaTargets(map,[],choice,2.5,2.5,3,0).map(t=>t.id),['other']);
});

test('creatures preserve bonuses and use their own modifiers for linked attacks, saves and healing',()=>{
  const campaign=campaignFixture(),mon=campaign.compendium.monsters[0];
  mon.attributes={...mon.attributes,int:18,for:8};
  const token=tokenFixture('caster',{referenceId:mon.id});
  const ability={...campaign.compendium.abilities[0],id:'custom-83',name:'Luz do norte',
    aoeShape:undefined,isTeleport:false,attackFormula:'1d20 + @int',damageFormula:'2d6 + @int',damageType:'Frio',
    saveSkillId:'ref',saveDcFormula:'10 + @int'};
  campaign.compendium.abilities.push(ability);
  const attack=buildMonsterAttackFromAbility(ability,7);
  const aim=()=>buildPendingAttackFromMonsterAttack({token,attack,campaign});
  assert.equal(aim().attackFormula,'1d20 + 7');
  assert.equal(aim().saveSkillId,undefined);
  attack.damageFormula='2d6';
  assert.equal(aim().damageFormula,'2d6 + 4');
  attack.damageFormula='3d4 + @for';
  assert.equal(aim().damageFormula,'3d4 - 1');
  ability.attackFormula='';
  assert.equal(aim().saveSkillId,'ref');
  assert.equal(aim().attackFormula,undefined);
  assert.equal(aim().saveDcFormula,'10 + 4');
  ability.attackFormula='1d20';
  assert.equal(aim().attackFormula,'1d20 + 7');
  attack.damageType='Cura';
  assert.equal(aim().attackFormula,undefined);
  assert.equal(aim().saveSkillId,undefined);
  assert.equal(creatureAbility(attack,[{...ability,id:'same-name'}]),undefined);
  assert.equal(creatureAbility({...attack,sourceAbilityId:undefined},[ability,{...ability,id:'other'}]),undefined);
  assert.equal(creatureAbility({...attack,sourceAbilityId:undefined,sourceItemId:'item'},[ability]),undefined);
});

test('per-token and template edits synchronize boss and paused encounters without reviving defeated copies',()=>{
  const c=campaignFixture(),model=c.compendium.monsters[0],map=c.maps.find(m=>m.id===c.activeMapId)!;
  const scope={kind:'monster' as const,id:model.id};
  const make=(id:string,hp:number)=>tokenFixture(id,{hp,maxHp:35,defense:14,referenceId:model.id});
  map.tokens=[make('leader',28),make('fallen',0)];
  c.maps.push({...map,id:'cave',tokens:[make('guard',23)]});
  const member=(tokenId:string,hp:number)=>({id:tokenId,tokenId,type:'monster' as const,name:tokenId,initiative:12,hp,maxHp:35,defense:14,
    speedMeters:6,remainingMoveMeters:2,actionAvailable:false,bonusActionAvailable:true,reactionAvailable:true,isHidden:false,color:'#aaa',effects:[]});
  c.combat={active:true,round:2,currentTurnIndex:0,combatants:[member('leader',28),member('fallen',0)]};
  c.pausedMapCombats={cave:{...c.combat,combatants:[member('guard',23)]}};
  c.activeBoss={id:'boss-banner',tokenId:'leader',name:'Rei',hp:28,maxHp:35,active:true,color:'#aaa',title:'Rei'};
  const own={...scope,tokenId:'leader'};
  const armor=editCreatureStat(c,own,'defense',19,creatureStatPlan(c,own,'defense',19)!.stamp);
  assert.deepEqual(armor.combat.combatants.map(b=>b.defense),[19,14]);
  assert.equal(armor.compendium.monsters[0].defense,model.defense);
  const plan=creatureStatPlan(armor,scope,'maxHp',20)!;
  assert.deepEqual([plan.affected,plan.loss],[2,11]);
  const next=editCreatureStat(armor,scope,'maxHp',20,plan.stamp);
  assert.deepEqual(next.combat.combatants.map(b=>[b.hp,b.maxHp,b.defense]),[[20,20,19],[0,20,14]]);
  assert.equal(next.pausedMapCombats?.cave.combatants[0].hp,20);
  assert.equal(next.combat.combatants[0].remainingMoveMeters,2);
  assert.deepEqual([next.activeBoss?.hp,next.activeBoss?.maxHp],[20,20]);
  assert.equal(editCreatureStat(next,scope,'maxHp',20,plan.stamp),next);
  armor.maps.find(m=>m.id===armor.activeMapId)!.tokens[0].hp=30;
  assert.equal(editCreatureStat(armor,scope,'maxHp',20,plan.stamp),armor);
});

test('combat closure lands one flyer without changing the copied map or permanent effects',()=>{
  const state=campaignFixture();
  const flyer=tokenFixture('f',{activeConditionIds:['cond-voando','cond-abencoado'],elevationMeters:12});
  state.maps[0].tokens=[flyer];
  state.maps.push({...state.maps[0],id:'other',tokens:[structuredClone(flyer)]});
  const {combatants}=buildCombatInitiative(state,undefined)!;
  state.combat={active:true,round:7,currentTurnIndex:0,combatants};
  combatants[0].effects=[1,3].map(n=>({id:'f'+n,label:'Voo',conditionId:'cond-voando',remainingRounds:n}));
  const rows=closingEffects(state);
  assert.equal(rows.length,1);
  assert.equal(rows[0].rounds,3);
  assert.equal(closeEncounter(state).maps[0].tokens[0].elevationMeters,12);
  const next=closeEncounter(state,[rows[0].key]);
  assert.deepEqual(next.maps[0].tokens[0],{...flyer,activeConditionIds:['cond-abencoado'],elevationMeters:0});
  assert.deepEqual(next.maps.at(-1)?.tokens[0],flyer);
  assert.equal(next.combat.active,false);
  assert.equal(state.combat.active,true);
});

test('legacy durations share expiry protection with identified timers of the same condition',()=>{
  const state=campaignFixture();
  const c=state.compendium.conditions[0];
  const legacy={id:'leg',label:c.name,remainingRounds:1};
  const effects=normalizeTimers(state,[legacy,{...legacy,id:'new',conditionId:c.id,remainingRounds:2}]);
  assert.equal(advanceTimers(effects).ended.length,0);
  assert.equal(advanceTimers(effects.slice(0,1)).ended[0].conditionId,c.id);
});

import {SignalReceipts,signalLifetime} from '../src/shared/mapSignals';

test('signal confirmations are scoped to viewer, map, room and time',()=>{
  const signals=new SignalReceipts();
  const audience=new Map([['a','player'],['b','player'],['c','other']]);
  signals.issue('signal','author','crypt',audience,0);
  assert.equal(signals.confirm('signal','a','player','forest','A',1),undefined);
  assert.equal(signals.confirm('signal','d','player','crypt','A',1),undefined);
  assert.equal(signals.confirm('signal','a','other','crypt','A',1),undefined);
  assert.equal(signals.confirm('signal','a','player','crypt','A',2)?.first,true);
  assert.deepEqual(signals.confirm('signal','b','player','crypt','B',3),{owner:'author',first:false,names:['A']});
  assert.equal(signals.confirm('signal','c','other','crypt','C',signalLifetime),undefined);
  signals.clear();
  assert.equal(signals.confirm('signal','c','other','crypt','C',4),undefined);
});

test('ending one legacy timer keeps a second source, rejects stale changes and lands the last flying token',()=>{
  const state=campaignFixture();
  const flight={...state.compendium.conditions[0],id:'cond-voando',name:'Voo da noite'};
  state.compendium.conditions=[flight];
  state.maps[0].tokens=['a','b'].map(id=>tokenFixture(id,{activeConditionIds:[flight.id],elevationMeters:6}));
  const {combatants}=buildCombatInitiative(state,undefined)!;
  state.combat={active:true,round:1,currentTurnIndex:0,combatants};
  const cb=combatants[0];
  cb.effects=[{id:'1',label:'Voo da noite',remainingRounds:1},{id:'2',label:'Voo',conditionId:flight.id,remainingRounds:3}];
  const row=clockRows(state,[cb])[0];
  const changed=setTimer(state,row,2,'');
  assert.equal(endClockRow(changed,row),changed);
  const kept=endClockRow(state,row);
  const token=(s:typeof state)=>s.maps[0].tokens.find(t=>t.id===cb.tokenId)!;
  assert.equal(token(kept).elevationMeters,6);
  assert.deepEqual(token(kept).activeConditionIds,[flight.id]);
  assert.equal(endClockRow(kept,row),kept);
  const landed=endClockRow(kept,clockRows(kept,[kept.combat.combatants[0]])[0]);
  assert.deepEqual(token(landed).activeConditionIds,[]);
  assert.equal(token(landed).elevationMeters,0);
  assert.equal(token(landed).hp,token(state).hp);
  assert.equal(landed.maps[0].tokens.find(t=>t.id!==cb.tokenId)?.elevationMeters,6);
});

import {turnPreview} from '../src/shared/turnPreview';

test('turn preview follows timer expiry, terrain, ownership and rewind without rolling',()=>{
  const state=campaignFixture();
  const map=state.maps[0];
  map.tokens=['a','b'].map(id=>tokenFixture(id,{activeConditionIds:['frost','frost']}));
  const {combatants}=buildCombatInitiative(state,undefined)!;
  state.combat={active:true,round:1,currentTurnIndex:0,combatants};
  const [a,b]=combatants;
  a.controlledByCharacterId='me';
  const frost={...state.compendium.conditions[0],id:'frost',name:'Frio',
    endOfTurnSave:{skillId:'reflex',dc:16},tickEffect:{mode:'damage' as const,trigger:'start' as const,formula:'2d8'}};
  state.compendium.conditions=[frost];
  b.effects=[{id:'clock',conditionId:'frost',label:'Frio',remainingRounds:1}];
  map.elementalSurfaces={'2,2':'fire'};
  map.weatherEffectsEnabled=true;
  map.weather='rain';
  const before=structuredClone(state);
  const preview=turnPreview(state,'gm');
  assert.deepEqual(preview.map(p=>p.steps.map(s=>s.kind)),[['save'],['expire','damage','rain']]);
  assert.match(preview[0].steps[0].detail,/CD 16/);
  assert.equal(preview[1].steps[1].name,'Piso em chamas');
  assert.deepEqual(state,before);
  assert.deepEqual(turnPreview(state,'player','me').map(p=>p.phase),['end']);
  assert.deepEqual(turnPreview(state,'player','other'),[]);
  b.controlledByCharacterId='me';
  state.combat.privateSuccessor='same-round';
  assert.deepEqual(turnPreview(state,'player','me').map(p=>p.phase),['end']);
  state.combat.privateSuccessor=undefined;
  map.tokens.forEach(t=>t.elevationMeters=3);
  b.effects[0].remainingRounds=2;
  assert.deepEqual(turnPreview(state,'gm')[1].steps.map(s=>s.detail),['Dano 2d8','Molhado']);
  state.combat.revisitedTurns=['1/'+b.id];
  assert.deepEqual(turnPreview(state,'gm'),[]);
});

test('terrain preview uses the altitude after expiry, and hides unrevealed fire from its owner',()=>{
  const state=campaignFixture(),map=state.maps[0];
  const flight={...state.compendium.conditions[0],id:'cond-voando',name:'Voando'};
  state.compendium.conditions=[flight];
  map.tokens=[tokenFixture('sky',{activeConditionIds:[flight.id],elevationMeters:5})];
  map.elementalSurfaces={'2,2':'fire'};
  map.fogEnabled=true;map.revealedCells=[];map.darknessEnabled=false;
  map.weatherEffectsEnabled=false;
  const {combatants}=buildCombatInitiative(state,undefined)!;
  state.combat={active:true,round:1,currentTurnIndex:0,combatants};
  const cb=combatants[0];
  cb.controlledByCharacterId='pilot';
  cb.effects=[{id:'end',label:flight.name,remainingRounds:1}];
  const preview=(gm=false)=>turnPreview(state,gm?'gm':'player','pilot').flatMap(p=>p.steps.map(s=>s.kind));
  assert.deepEqual(preview(),['expire','land']);
  assert.deepEqual(preview(true),['expire','land','damage']);
  map.revealedCells=['2,2'];
  assert.deepEqual(preview(),['expire','land','damage']);
  cb.effects.push({id:'later',label:flight.name,conditionId:flight.id,remainingRounds:2});
  assert.deepEqual(preview(),[]);
  assert.equal(map.tokens[0].elevationMeters,5);
});

test('initiative edits preserve the acting identity, resources and effects after another turn begins',()=>{
  const c=campaignFixture();
  c.maps[0].tokens=[tokenFixture('first'),tokenFixture('second')];
  const before={active:true,openingId:'first',round:1,currentTurnIndex:0,combatants:buildCombatInitiative(c,undefined)!.combatants};
  const live=structuredClone(before);
  live.currentTurnIndex=1;
  Object.assign(live.combatants[0],{reactionAvailable:false,actionsRemaining:0,remainingMoveMeters:0});
  const after=structuredClone(before);
  after.combatants[0].initiative=-1;
  after.combatants.reverse();
  after.currentTurnIndex=1;
  const merged=mergeCombatEdit(live,before,after);
  assert.equal(merged.combatants[merged.currentTurnIndex].id,live.combatants[1].id);
  assert.deepEqual(merged.combatants[1],{...live.combatants[0],initiative:-1});
  assert.equal(mergeCombatEdit(live,null,before),live);
  const next={...live,openingId:'second'};
  assert.equal(mergeCombatEdit(next,before,after),next);
  const ended={...live,active:false,combatants:[]};
  assert.equal(mergeCombatEdit(ended,before,after),ended);
});

test('a map edit preserves concurrent coordinates, new arrivals and replacements, with independent IDs per map',()=>{
  const base=campaignFixture().maps[0];
  const prev=[{...base,id:'a',tokens:[tokenFixture('one'),tokenFixture('two'),tokenFixture('three')]},
    {...base,id:'b',tokens:[tokenFixture('one')]}];
  const edit=structuredClone(prev);
  edit[0].name='Tower';
  edit[0].tokens[0].color='red';
  edit[0].tokens[1].x=8;
  edit[0].tokens.pop();
  edit[1].tokens[0].y=6;
  const live=structuredClone(prev);
  live[0].tokens[0].x=7;
  live[0].tokens[0].isHidden=true;
  live[0].tokens[1].referenceId='replacement';
  live[0].tokens.push(tokenFixture('new'));
  live[0].weather='rain';
  const patch=JSON.parse(JSON.stringify(describeMapChanges(prev,edit)));
  const result=mergeMapChanges(live,edit,patch);
  assert.deepEqual(result[0].tokens.map(t=>t.id),['one','two','new']);
  assert.deepEqual(result[0].tokens[0],{...live[0].tokens[0],color:'red'});
  assert.deepEqual(result[0].tokens[1],live[0].tokens[1]);
  assert.deepEqual(result[1].tokens[0],edit[1].tokens[0]);
  assert.equal(result[0].weather,'rain');
  assert.equal(result[0].name,'Tower');
});

test('late map patches retain new maps and never recreate deleted maps or tokens',()=>{
  const m=campaignFixture().maps[0];
  const prev=[{...m,id:'kept',tokens:[tokenFixture('lost')]},{...m,id:'old'}];
  const live=[{...m,id:'kept',tokens:[]},{...m,id:'new'}];
  const edit=structuredClone(prev);
  edit[0].tokens[0].x++;
  const result=mergeMapChanges(live,edit,describeMapChanges(prev,edit));
  assert.deepEqual(result,live);
});

test('a paused encounter keeps concurrent damage when a reaction is spent and an old map is revisited',()=>{
  const c=campaignFixture();
  c.maps[0].tokens=[tokenFixture('one'),tokenFixture('two')];
  const original={active:true,openingId:'a',round:3,currentTurnIndex:1,combatants:buildCombatInitiative(c,undefined)!.combatants};
  const id='paused';
  c.maps.push({...c.maps[0],id});
  c.pausedMapCombats={[id]:structuredClone(original)};
  const next=structuredClone(c);
  const base={mapId:c.activeMapId,tokenIds:[],combatantIds:[],pausedBefore:{[id]:original}};
  c.pausedMapCombats[id].combatants[0].hp=3;
  next.pausedMapCombats![id].combatants[1].reactionAvailable=false;
  const merged=mergePausedCombats(c,next,base)!;
  assert.equal(merged[id].combatants[0].hp,3);
  assert.equal(merged[id].combatants[1].reactionAvailable,false);
  assert.equal(mergePausedCombats(c,next,{...base,pausedBefore:null}),c.pausedMapCombats);
  const back={...next,activeMapId:id};
  const resumed=switchCombatMap(c,{...back,pausedMapCombats:mergePausedCombats(c,back,base)});
  assert.equal(resumed.combat.combatants[0].hp,3);
  assert.equal(resumed.combat.currentTurnIndex,1);
  assert.equal(resumed.combat.round,3);
});
