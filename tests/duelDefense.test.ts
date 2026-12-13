import {criticalFormula,criticalOdds,criticalFaces,hasCriticalDie} from '../src/shared/criticalDice';
import {evaluateFormula} from '../src/shared/rulesEngine';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {decideDefense,dodgeRange,defenseOptions} from '../src/shared/duelDefense';
import type {CombatDuelState} from '../src/shared/types';

function setup(){
  const c=campaignFixture();
  const hero=c.characters[0];
  hero.hp=10;hero.mp=4;hero.activeConditionIds=[];hero.knownAbilityIds=[];
  hero.customAbilities=[
    {id:'ward',name:'Barreira',arcaneShieldReaction:true,actionType:'Reação',costMp:3,range:'Pessoal',rarity:'comum',description:''},
    {id:'dodge',costMp:0,name:'Esquiva Sobrenatural',actionType:'Reação',range:'Pessoal',rarity:'comum',description:''}];
  c.maps.find(m=>m.id===c.activeMapId)!.tokens=[tokenFixture('target',{type:'character',referenceId:hero.id,hp:10,activeConditionIds:[]})];
  const d:CombatDuelState={id:'test',defenderTokenId:'target',defenderName:hero.name,defenderColor:'#abc',defenderDefense:12,
    defenderHpBefore:10,defenderMaxHp:10,attackerName:'Eco',attackerColor:'#def',actionTitle:'Fogo',diceSkin:'gold',attackRolledDice:[],
    phase:'attack-result',attackTotal:13,hitSuccess:true,isCrit:false,isFumble:false,damageFormula:'2d6+3',damageType:'Fogo',
    defenderCanShieldReaction:true,defenderCanUncannyDodge:true,pendingShieldEffects:true};
  return {c,d,hero};
}

test('Defesa igual ao ataque não bloqueia. Escudo automático impede o acerto e não pode ser repetido',()=>{
  const {c,d}=setup();
  const defense=defenseOptions(c,d).defense;
  assert.equal(decideDefense(c,{...d,attackTotal:defense},'shield')?.duel.hitSuccess,true);
  const result=decideDefense(c,{...d,attackTotal:undefined},'shield')!;
  assert.equal(result.duel.hitSuccess,false);
  assert.equal(result.campaign.characters[0].mp,1);
  assert.equal(decideDefense(result.campaign,result.duel,'dodge'),undefined);
});

test('Esquiva inclui os dados críticos, arredonda para baixo e preserva a mana',()=>{
  const {c,d}=setup();
  d.isCrit=true;d.critMultiplier=3;
  assert.deepEqual(dodgeRange(c,d),{min:9,max:39,low:4,high:19});
  assert.equal(decideDefense(c,d,'shield'),undefined);
  const result=decideDefense(c,d,'dodge')!;
  assert.equal(result.duel.reactionUncannyDodgeApplied,true);
  assert.equal(result.campaign.characters[0].mp,4);
  assert.equal(result.duel.pendingShieldEffects,false);
  assert.deepEqual(dodgeRange(c,{...d,damageFormula:'1'}),{min:1,max:1,low:1,high:1});
});

test('Perda de recurso ou de consciência antes do clique não consome a defesa e permite passar',()=>{
  const {c,d,hero}=setup();
  hero.mp=1;
  assert.equal(decideDefense(c,d,'shield'),undefined);
  hero.hp=0;
  assert.equal(decideDefense(c,d,'dodge'),undefined);
  assert.equal(decideDefense(c,d,'pass')?.campaign,c);
  assert.equal(decideDefense(c,{...d,phase:'damage-result'},'pass'),undefined);
});

test('critical preview and resolved damage count only dice, never the flat modifier',()=>{
  for(const [value,n] of [[undefined,2],[1,2],[3,3],[9,4]] as const){
    const result=evaluateFormula('1d12 + d4 + 4',undefined,undefined,{isCritDamage:true,critMultiplier:value});
    assert.equal(result.resolvedFormula,n+'d12+'+n+'d4+4');
    assert.equal(result.rolledDice.length,n*2);
    assert.equal(result.total,result.rolledDice.reduce((s,d)=>s+d.value,4));
    assert.equal(criticalFormula('1D12 + @for - 2d4',value),n+'d12 + @for - '+2*n+'d4');
  }
  assert.equal(criticalFormula('4 + @des',3),'4 + @des');
  assert.equal(evaluateFormula('1d12+4',undefined,undefined,{critMultiplier:3}).resolvedFormula,'1d12+4');
});

test('d20 critical odds match all pairs and the actual eligible die',()=>{
  for(const threshold of [15,16,17,18,19,20]){
    let high=0,low=0;
    for(let a=1;a<=20;a++)for(let b=1;b<=20;b++){
      if(Math.max(a,b)>=threshold)high++;
      if(Math.min(a,b)>=threshold)low++;
    }
    assert.deepEqual(criticalOdds(threshold),{normal:(21-threshold)*5,advantage:high/4,disadvantage:low/4});
  }
  assert.equal(criticalFaces(14),'15–20');
  assert.equal(criticalFaces(24),'20');
  assert.ok(hasCriticalDie('2 + 1d20 + @for'));
  assert.ok(!hasCriticalDie('2d20 + 1d6'));
});
