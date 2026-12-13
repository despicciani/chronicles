import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture,tokenFixture} from './fixtures';
import {practiceSheet,rehearse} from '../src/shared/abilityRehearsal';
import {validDiceFormula,buildMonsterAttackFromAbility} from '../src/shared/rulesEngine';
import type {AbilityDef} from '../src/shared/types';

const a:AbilityDef={name:'Fagulha',id:'spark',category:'Magia',duration:'',description:'',actionType:'Padrão',costMp:2,
  attackFormula:'1d20 + INT',damageFormula:'2d8 + 3',damageType:'Fogo',range:'18m'};
test('practice uses actual linked monster bonus, crit dice, and never changes the sheet',t=>{
  const c=campaignFixture();
  const monster=c.compendium.monsters[0];
  const token=tokenFixture('mob',{referenceId:monster.id});
  monster.attacks=[buildMonsterAttackFromAbility(a,7)];
  c.compendium.abilities=[a];
  const before=JSON.stringify(c);
  const sheet=practiceSheet(c,a,{token})!;
  assert.equal(sheet.attack,'1d20 + 7');
  t.mock.method(Math,'random',()=>.999);
  const hit=rehearse(sheet,40,0,'normal');
  assert.equal(hit.check?.total,27);
  assert.equal(hit.total,35);
  assert.equal(hit.critical,true);
  assert.equal(JSON.stringify(c),before);
});
test('private save rounds down, respects no damage on success and natural one',t=>{
  const c=campaignFixture();
  const ability={...a,attackFormula:'',saveDcFormula:'16',saveSkillId:c.compendium.skills[0].id,damageFormula:'9'};
  const sheet=practiceSheet(c,ability,{hero:c.characters[0]})!;
  let random=0.999;
  t.mock.method(Math,'random',()=>random);
  assert.equal(rehearse(sheet,10,-20,'normal').total,4);
  assert.equal(rehearse({...sheet,half:false},10,2,'normal').total,0);
  random=0;
  assert.equal(rehearse(sheet,10,50,'normal').total,9);
});
test('the editor rejects oversized dice pools and impossible face counts',()=>{
  for(const value of ['0d6','101d6','60d6+41d4','2d10001','999999999999999d20'])assert.equal(validDiceFormula(value),false);
  assert.equal(validDiceFormula('1 d 20 + 99d10000 + @FOR'),true);
});
