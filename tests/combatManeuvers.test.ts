import { syncCampaignDerivedCharacterStats } from '../src/shared/rulesEngine';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCombatInitiative } from '../src/shared/combatInitiative';
import {shovePlan,resolveShove,shoveWins,preserveShove} from '../src/shared/shove';
import {aidChoice,giveAid,preserveAid,spendAid} from '../src/shared/aid';
import { checkJump, findHelpRecipient, leavesThreatenedReach, preventsOpportunity, resolveJump } from '../src/shared/combatManeuvers';
import { evaluateTacticalAttackModifiers, parseHeroPayloadFromJson } from '../src/shared/rulesEngine';
import { campaignFixture, tokenFixture } from './fixtures';

function encounter() {
  const campaign = campaignFixture();
  const map = campaign.maps.find(m => m.id === campaign.activeMapId)!;
  const mover = tokenFixture('mover');
  map.tokens = [mover];
  map.terrainCells = {};
  map.gmMarkers = [];
  campaign.settings.gridSquareMeters = 1.5;
  campaign.combat = { active: true, round: 1, currentTurnIndex: 0,
    combatants: buildCombatInitiative(campaign, undefined, () => 0.5)!.combatants };
  return { campaign, map, mover };
}

test('weapon inexperience adds disadvantage and cancels an existing advantage', () => {
  const roll = evaluateTacticalAttackModifiers({ untrainedWeapon: true });
  assert.equal(roll.effectiveAdvantageMode, 'disadvantage');
  assert.ok(roll.summaryBadges.some(label => label.includes('Arma sem proficiência')));
  assert.equal(evaluateTacticalAttackModifiers({ untrainedWeapon: true, manualAdvantageMode: 'advantage' }).effectiveAdvantageMode, 'normal');
});

test('prone penalizes the attacker and grants adjacent advantage without penalizing a distant shot', () => {
  const attackerToken = tokenFixture('archer');
  const defenderToken = tokenFixture('target', { x: 8, activeConditionIds: ['cond-caido'] });
  const shot = { attackerToken, defenderToken, actionTitle: 'Arco', range: '18m' };
  assert.equal(evaluateTacticalAttackModifiers(shot).effectiveAdvantageMode, 'normal');
  assert.equal(evaluateTacticalAttackModifiers({ ...shot, manualAdvantageMode: 'advantage' }).effectiveAdvantageMode, 'advantage');
  attackerToken.activeConditionIds = ['cond-caido'];
  assert.equal(evaluateTacticalAttackModifiers(shot).effectiveAdvantageMode, 'disadvantage');
  attackerToken.activeConditionIds = [];
  defenderToken.x = attackerToken.x + 1;
  assert.equal(evaluateTacticalAttackModifiers({ ...shot, actionTitle: 'Espada', range: 'Corpo a corpo' }).effectiveAdvantageMode, 'advantage');
});

test('landing preview is read-only and follows the same turn, occupation and bonus rules as the jump', () => {
  const {campaign,map,mover} = encounter();
  const inspect = () => checkJump(campaign,map.id,mover.id,4,4,false);
  const before = JSON.stringify(campaign);
  assert.equal(inspect().landing?.distanceMeters,3);
  assert.equal(JSON.stringify(campaign),before);
  map.tokens.push(tokenFixture('ambush',{x:4,y:4,name:'Segredo',hideNameFromPlayers:true}));
  assert.doesNotMatch(inspect().error || '', /Segredo/);
  assert.match(inspect().error || '',/ocupado/);
  map.tokens.pop();
  campaign.combat.combatants[0].bonusActionAvailable=false;
  assert.match(inspect().error || '',/bônus/);
  assert.equal(inspect().error,resolveJump(campaign,map.id,mover.id,4,4,false).error);
  campaign.combat.currentTurnIndex=1;
  assert.match(inspect().error || '',/turno/);
});

test('jump crosses cover and creatures and spends only one bonus on landing', () => {
  const { campaign, map, mover } = encounter();
  map.terrainCells = { '3,2': 'cover' };
  map.tokens.push(tokenFixture('between', { x: 3 }));
  const jump = (x: number) => resolveJump(campaign, map.id, mover.id, x, 2, false);
  assert.ok(jump(2).error);
  assert.ok(jump(3).error);
  assert.ok(jump(5).error);
  const result = jump(4);
  assert.ok(result.state);
  assert.equal(result.distance, 3);
  assert.equal(result.state.maps.find(m => m.id === map.id)!.tokens[0].x, 4);
  assert.equal(result.state.combat.combatants[0].remainingMoveMeters, campaign.combat.combatants[0].remainingMoveMeters);
  assert.equal(result.state.combat.combatants[0].bonusActionAvailable, false);
  assert.ok(resolveJump(result.state, map.id, mover.id, 2, 2, false).error);
  assert.equal(campaign.combat.combatants[0].bonusActionAvailable, true);
  map.terrainCells['3,2'] = 'wall';
  assert.ok(jump(4).error);
  map.terrainCells = {};
  campaign.combat.currentTurnIndex = 1;
  assert.ok(jump(4).error);
  campaign.combat.active = false;
  assert.ok(jump(4).error);
});

test('help finds a living adjacent ally on the acting map and gives a monster an actual roll advantage', () => {
  const { campaign, map, mover } = encounter();
  map.tokens.push(tokenFixture('enemy', { x:3, faction:'ally' }), tokenFixture('down', { y:3, hp:0 }),
    tokenFixture('distant', { x:5 }));
  assert.equal(findHelpRecipient(campaign,map,mover,false), undefined);
  const ally = tokenFixture('ally', { y:3, helpedNextAttack:true });
  map.tokens.push(ally);
  assert.equal(findHelpRecipient(campaign,map,mover,false), ally);
  assert.equal(evaluateTacticalAttackModifiers({attackerToken:ally}).effectiveAdvantageMode,'advantage');
});

test('opportunity checks each departure even when the route ends adjacent', () => {
  const {map, mover} = encounter();
  const enemy = tokenFixture('enemy', {x:1});
  const path = [{x:2,y:2},{x:3,y:2},{x:3,y:3},{x:2,y:3}];
  assert.equal(leavesThreatenedReach(map,mover,enemy,path,1.5), true);
  assert.equal(leavesThreatenedReach(map,mover,enemy,[path[0],path[3]],1.5), false);
  const cond = {id:'custom', name:'Velocidade (Haste)',description:'',icon:'',color:'red',modifiers:[]};
  assert.equal(preventsOpportunity(cond.id,[cond]),false);
  assert.equal(preventsOpportunity(cond.id,[{...cond,preventsOpportunityAttacks:true}]),true);
  assert.equal(preventsOpportunity('cond-invisivel',[{...cond,id:'cond-invisivel',preventsOpportunityAttacks:false}]),false);
});

test('vault round trip retains spent Action Surge and empty HP and MP', () => {
  const campaign = campaignFixture();
  const character = {...campaign.characters[0],hp:0,mp:0,actionSurgeUsed:true};
  const restored = parseHeroPayloadFromJson(JSON.parse(JSON.stringify({character})),campaign)!;
  assert.deepEqual([restored.hp,restored.mp,restored.actionSurgeUsed],[0,0,true]);
});

test('a landing token finds a free ground footprint and preserves the occupant', () => {
  const c=campaignFixture();
  const m=c.maps[0], flyer={...m.tokens[0],x:2,y:2,elevationMeters:6}, ground={...m.tokens[1],x:2,y:2,elevationMeters:0};
  m.tokens=[flyer,ground]; m.terrainCells={}; m.wallMeta={}; m.gmMarkers=[];
  const landed=syncCampaignDerivedCharacterStats({...c,maps:[{...m,tokens:[{...flyer,elevationMeters:0},ground]}]},c).maps[0].tokens;
  assert.equal(landed[0].elevationMeters,0);
  assert.notDeepEqual([landed[0].x,landed[0].y],[2,2]);
  assert.deepEqual([landed[1].x,landed[1].y],[2,2]);
});

test('Ajudar usa o aliado escolhido uma vez e protege o gasto e a vantagem',()=>{
  const {campaign:c,map,mover}=encounter();
  map.tokens.push(tokenFixture('first',{x:3}),tokenFixture('chosen',{x:3,y:3}));
  const q={...aidChoice(c,map.id,mover),allyId:'chosen',revision:0};
  assert.throws(()=>giveAid(c,q,'other','a'));
  const next=giveAid(c,q,undefined,'help');
  assert.throws(()=>giveAid(next,q,undefined,'repeat'));
  const kept=preserveAid(next,c);
  const [,first,chosen]=kept.maps.find(m=>m.id===map.id)!.tokens;
  assert.equal(first.helpedNextAttack,undefined);
  assert.equal(chosen.helpedNextAttack,true);
  assert.equal(kept.combat.combatants[0].actionsRemaining,0);
  assert.equal(spendAid(chosen,undefined),chosen);
  const spent=spendAid(chosen,1);
  assert.equal(spent.helpedNextAttack,undefined);
  const after={...kept,maps:kept.maps.map(m=>({...m,tokens:m.tokens.map(t=>t===chosen?spent:t)}))};
  assert.equal(preserveAid(after,next).maps.find(m=>m.id===map.id)!.tokens[2].aidRevision,2);
});
test('Ajudar rejeita aliado já apoiado, distante, caído a zero ou fora de vista',()=>{
  const {campaign:c,map,mover}=encounter();
  const q={...aidChoice(c,map.id,mover),allyId:'second',revision:0};
  for(const patch of [{helpedNextAttack:true},{x:6},{hp:0},{elevationMeters:6}]){
    map.tokens=[mover,tokenFixture('second',{x:3,...patch})];
    assert.throws(()=>giveAid(c,q,undefined,'help'));
  }
  map.fogEnabled=true;map.revealedCells=['2,2'];
  map.tokens=[mover,tokenFixture('second',{x:3})];
  assert.equal(findHelpRecipient(c,map,mover,false),undefined);
});

test('Empurrar projeta o corpo inteiro, respeita paredes, altura, diagonal e limites',()=>{
  const {campaign:c,map,mover}=encounter();
  const target=tokenFixture('rival',{x:3,y:3,size:2});
  map.tokens.push(target);
  c.settings.gridSquareMeters=1;
  const plan=()=>shovePlan(c,map,mover,target);
  const p=plan();
  assert.deepEqual([p.x,p.y,p.reason,p.unit],[4,4,'',1]);
  map.terrainCells={'5,5':'wall'};
  assert.match(plan().reason,/parede/);
  map.terrainCells={};
  const obstacle=tokenFixture('secret',{x:5,y:5,isHidden:true});
  map.tokens.push(obstacle);
  assert.equal(plan().reason,'Sem espaço para o deslocamento.');
  obstacle.elevationMeters=3;
  assert.equal(plan().reason,'');
  target.elevationMeters=2;
  assert.match(plan().reason,/Aproxime/);
  target.elevationMeters=0;
  map.gridWidth=5;
  assert.match(plan().reason,/Fim/);
});
test('Empurrar mantém desempate, críticos e falha crítica',()=>{
  const die=(total:number,isCrit=false,isFumble=false)=>({total,isCrit,isFumble});
  assert.ok(shoveWins(die(12),die(12)));
  assert.ok(shoveWins(die(20,true),die(22)));
  assert.ok(!shoveWins(die(23),die(20,true)));
  assert.ok(!shoveWins(die(7,false,true),die(6)));
});
test('Empurrar revalida posição, sala e ação, sem cobrar duas vezes',()=>{
  const {campaign:c,map,mover}=encounter();
  const target=tokenFixture('rival',{x:3});
  map.tokens.push(target);
  const q={mapId:map.id,actorId:mover.id,targetId:target.id,stamp:shovePlan(c,map,mover,target).stamp};
  assert.throws(()=>resolveShove(c,q,'other','p','1'));
  target.y=3;
  assert.throws(()=>resolveShove(c,q,undefined,'p','1'),/mudou/);
  target.y=2;
  const {state,entry,moved}=resolveShove(c,q,undefined,'p','1');
  assert.throws(()=>resolveShove(state,q,undefined,'p','2'));
  const kept=preserveShove(state,c);
  assert.equal(kept.combat.combatants[0].bonusActionAvailable,false);
  assert.equal(kept.maps.find(m=>m.id===map.id)!.tokens[1].x,moved?4:3);
  assert.ok(entry.details?.includes(moved?'Empurrado':'Resistiu'));
});

test('Empurrão secreto não expõe o alvo na Crônica e clique repetido poupa a segunda ação bônus',t=>{
  const {campaign:c,map,mover}=encounter();
  const target=tokenFixture('secreto',{x:3,isHidden:true});
  map.tokens.push(target);
  c.combat.combatants[0].bonusActionsRemaining=2;
  const q={mapId:map.id,actorId:mover.id,targetId:target.id,stamp:shovePlan(c,map,mover,target).stamp};
  const random=t.mock.method(Math,'random',()=>.01);
  random.mock.mockImplementationOnce(()=>.99);
  const {state,entry,moved}=resolveShove(c,q,undefined,'gm','first');
  assert.ok(entry.isSecret&&moved);
  assert.equal(state.combatLog,c.combatLog);
  assert.equal(state.combat.combatants[0].bonusActionsRemaining,1);
  assert.throws(()=>resolveShove(state,q,undefined,'gm','second'));
  assert.equal(preserveShove(state,c).maps.find(m=>m.id===map.id)!.tokens[1].x,4);
});
