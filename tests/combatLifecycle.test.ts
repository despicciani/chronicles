import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCombatInitiative } from '../src/shared/combatInitiative';
import { buildCombatMvpSummary } from '../src/shared/combatMvp';
import { campaignFixture, tokenFixture } from './fixtures';

test('initiative uses the opening attack map and keeps hidden tokens out of the ceremony', () => {
  const campaign = campaignFixture();
  campaign.activeMapId = campaign.maps[0].id;
  campaign.maps[0].tokens = [tokenFixture('other-map')];
  campaign.maps[1].tokens = [tokenFixture('opener'), tokenFixture('hidden', { isHidden: true })];
  const rolls = [0, 0.99];
  const initiative = buildCombatInitiative(campaign, { tokenId: 'opener', actionCost: 'Padrão' }, () => rolls.shift()!);
  assert.ok(initiative);
  assert.deepEqual(initiative.combatants.map(({ tokenId }) => tokenId), ['hidden', 'opener']);
  assert.deepEqual(initiative.ceremonyEntries.map(({ name }) => name), ['opener']);
  const opener = initiative.combatants[1];
  assert.equal(opener.actionsRemaining, 0);
  assert.equal(opener.pendingOpeningCost, 'Padrão');
});

test('an opening attacker who acts first has already spent the action without a deferred cost', () => {
  const campaign = campaignFixture();
  const map = campaign.maps.find((entry) => entry.id === campaign.activeMapId)!;
  map.tokens = [tokenFixture('opener')];
  const initiative = buildCombatInitiative(campaign, { tokenId: 'opener', actionCost: 'Bônus' }, () => 0.5);
  assert.ok(initiative);
  assert.equal(initiative.combatants[0].bonusActionsRemaining, 0);
  assert.equal(initiative.combatants[0].pendingOpeningCost, null);
  map.tokens = [];
  assert.equal(buildCombatInitiative(campaign, undefined), null);
});

test('the victory summary tallies defeats and chooses damage, healing and critical leaders', () => {
  const campaign = campaignFixture();
  const map = campaign.maps.find((entry) => entry.id === campaign.activeMapId)!;
  map.tokens = [tokenFixture('enemy', { hp: 0 }), tokenFixture('hero', { type: 'character', hp: 0 })];
  const initiative = buildCombatInitiative(campaign, undefined, () => 0.5);
  assert.ok(initiative);
  const summary = buildCombatMvpSummary({ ...campaign.combat, round: 3, combatants: initiative.combatants }, {
    a: { name: 'A', color: '#111', damage: 12, healing: 0, crits: 2 },
    b: { name: 'B', color: '#222', damage: 12, healing: 5, crits: 0 },
    c: { name: 'C', color: '#333', damage: 0, healing: 8, crits: 0 },
  });
  assert.equal(summary.rounds, 3);
  assert.equal(summary.enemiesDefeated, 1);
  assert.equal(summary.totalDamageDealt, 24);
  assert.equal(summary.totalHealingDone, 13);
  assert.deepEqual(summary.participants.map(({ name }) => name), ['B', 'A', 'C']);
  assert.equal(summary.topDamageDealer?.name, 'B');
  assert.equal(summary.topHealer?.name, 'C');
  assert.equal(summary.topCrits?.name, 'A');
});

import {creditImpact,finalizeReport} from '../server/battleRecord';
import type {CombatLogEntry} from '../src/shared/types';

test('shared battle report protects hidden names and only counts visible defeated enemies',()=>{
  const state=campaignFixture();
  state.maps[0].tokens=[tokenFixture('spy',{name:'Barão',hideNameFromPlayers:true}),
    tokenFixture('secret',{isHidden:true,hp:0}),tokenFixture('ally',{faction:'ally',hp:0}),
    tokenFixture('enemy',{faction:'enemy',hp:0})];
  state.combat={active:true,currentTurnIndex:0,round:2,combatants:buildCombatInitiative(state,undefined)!.combatants};
  const hit={id:'hit',category:'damage',vitality:{tokenId:'enemy',hpApplied:-4,tempApplied:-2}} as CombatLogEntry;
  assert.equal(creditImpact(state,hit,{},false),state);
  assert.equal(creditImpact(state,hit,{sourceTokenId:'secret'},false),state);
  const credited=creditImpact(state,hit,{sourceTokenId:'spy'},true);
  const summary=finalizeReport(credited);
  assert.equal(summary.enemiesDefeated,1);
  assert.equal(summary.totalDamageDealt,6);
  assert.equal(summary.topCrits?.name,'???');
  assert.ok(!JSON.stringify(summary).includes('Barão'));
});

test('a long fight keeps totals after older receipts roll off the Chronicle',()=>{
  let state=campaignFixture();
  state.maps[0].tokens=[tokenFixture('caster'),tokenFixture('target')];
  state.combat={active:true,currentTurnIndex:0,round:20,combatants:buildCombatInitiative(state,undefined)!.combatants};
  for(let i=0;i<140;i++){
    const hit={id:String(i),category:'heal',vitality:{tokenId:'target',hpApplied:2,tempApplied:0}} as CombatLogEntry;
    state=creditImpact(state,hit,{sourceTokenId:'caster'},false);
  }
  assert.equal(finalizeReport(state).totalHealingDone,280);
  assert.equal(state.battleBooks?.[0].receipts.length,120);
});

import {battlePreview,payBattle,withRewards} from '../src/shared/battleRewards';
import type {BattlePayment} from '../src/shared/types';

test('downed heroes earn battle XP, dead heroes cannot and the report pays once',()=>{
  const state=campaignFixture();
  const [hero,dead]=state.characters;
  hero.hp=0;
  hero.level=1;
  hero.xp=290;
  state.settings.xpThresholds=[0,300,900];
  dead.deathSaves={successes:0,failures:3};
  const report=withRewards(state,buildCombatMvpSummary(state.combat,{}));
  state.battleReports=[report];
  const plan=battlePreview(state,report,[hero.id],20);
  assert.equal(plan.recipients[0].level,2);
  assert.equal(battlePreview(state,report,[dead.id],20).valid,false);
  const cmd:BattlePayment={kind:'battle-xp',reportId:report.id,heroIds:[hero.id],amount:20,preview:plan.stamp};
  const next=payBattle(state,cmd);
  assert.equal(next.characters[0].level,2);
  assert.equal(next.characters[0].xp,310);
  assert.equal(next.characters[0].hp,0);
  assert.equal(next.characters[1].xp,dead.xp);
  assert.equal(payBattle(next,cmd),next);
  assert.equal(payBattle(next,{...cmd,amount:200}),next);
});

test('changed previews, duplicate recipients, expired reports and legacy reports cannot pay',()=>{
  const state=campaignFixture();
  const hero=state.characters[0];
  const report=withRewards(state,buildCombatMvpSummary(state.combat,{}));
  state.battleReports=[report];
  const plan=battlePreview(state,report,[hero.id],150);
  const cmd:BattlePayment={kind:'battle-xp',reportId:report.id,heroIds:[hero.id],amount:150,preview:plan.stamp};
  assert.throws(()=>payBattle(state,{...cmd,heroIds:[hero.id,hero.id]}));
  assert.throws(()=>payBattle(state,{...cmd,amount:1.5}));
  hero.xp=(hero.xp??0)+10;
  assert.throws(()=>payBattle(state,cmd));
  state.battleReports=[{...report,reward:undefined}];
  assert.throws(()=>payBattle(state,cmd));
  state.battleReports=[];
  assert.throws(()=>payBattle(state,cmd));
});

import {editBattle,rememberBattle,pendingReward,matchesReport} from '../src/shared/battleArchive';

test('eight recent reports plus older pins and pending awards survive a long campaign',()=>{
  const state=campaignFixture();
  const make=(id:string)=>({...buildCombatMvpSummary(state.combat,{}),id});
  const pending=withRewards(state,make('old'));
  const pinned={...make('pin'),pinned:true};
  let history:NonNullable<typeof state.battleReports>=[pending,pinned,make('legacy')];
  for(let i=1;i<=25;i++)history=rememberBattle(make(String(i)),history);
  assert.deepEqual(history.map(r=>r.id),['25','24','23','22','21','20','19','18','old','pin']);
  state.battleReports=history;
  const plan=battlePreview(state,pending,[state.characters[0].id],50);
  const paid=payBattle(state,{kind:'battle-xp',heroIds:[state.characters[0].id],amount:50,reportId:'old',preview:plan.stamp});
  assert.ok(paid.battleReports?.some(r=>r.id==='old'&&r.reward?.paid));
  const after=rememberBattle(make('26'),paid.battleReports);
  assert.equal(after.length,9);
  assert.equal(after.at(-1)?.id,'pin');
  assert.equal(after.some(r=>r.id==='old'),false);
});

test('skip XP is reversible and blocks stale payments, titles and repeated edits',()=>{
  const state=campaignFixture();
  const report=withRewards(state,buildCombatMvpSummary(state.combat,{}));
  state.battleReports=[report];
  const heroIds=[state.characters[0].id];
  const payment:BattlePayment={kind:'battle-xp',heroIds,amount:25,reportId:report.id,
    preview:battlePreview(state,report,heroIds,25).stamp};
  const base={kind:'battle-archive' as const,reportId:report.id,revision:0};
  const skipped=editBattle(state,{...base,edit:{skipXp:true}});
  assert.equal(pendingReward(skipped.battleReports![0]),false);
  assert.throws(()=>payBattle(skipped,payment));
  assert.throws(()=>editBattle(skipped,{...base,edit:{title:'stale'}}));
  const open=editBattle(skipped,{...base,revision:1,edit:{skipXp:false}});
  const paid=payBattle(open,payment);
  assert.throws(()=>editBattle(paid,{...base,revision:2,edit:{skipXp:true}}));
  const named=editBattle(paid,{...base,revision:2,edit:{title:'  Vigília   do Rei Oco '}});
  const saved=named.battleReports![0];
  assert.equal(saved.title,'Vigília do Rei Oco');
  assert.equal(matchesReport(saved,'rei vigilia'),true);
  assert.equal(matchesReport(saved,state.characters[0].name),true);
  assert.equal(matchesReport(saved,'outra batalha'),false);
  assert.equal(payBattle(named,payment),named);
});
