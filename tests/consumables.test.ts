import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consumableEffect,consumptionProblem,consumablePreview} from '../src/shared/consumables';
import {campaignFixture} from './fixtures';
import {computeCharacterStats} from '../src/shared/rulesEngine';
import type {ItemDef} from '../src/shared/types';

const item:ItemDef={id:'brew',name:'Elixir de mana',description:'Recupera 2d4 PM.',type:'Consumível',weight:1,valueGold:20};

test('legacy label and description remain usable until explicitly overridden',()=>{
  assert.equal(consumableEffect(item).isMpPotion,true);
  const healing=consumableEffect({...item,consumption:'hp'});
  assert.equal(healing.isHpPotion,true);
  assert.equal(healing.isMpPotion,false);
  assert.equal(healing.effectiveFormula,'2d4');
  assert.equal(consumableEffect({...item,consumption:'plain',damageFormula:'2d6'}).effectiveFormula,'');
  assert.deepEqual(consumableEffect({...item,consumption:'roll'}),{isHpPotion:false,isMpPotion:false,damagingPotion:false,effectiveFormula:'2d4'});
});

test('incomplete recipes block use and self damage requires an actual damage type',()=>{
  const toxic={...item,consumption:'harm' as const};
  assert.ok(consumptionProblem(toxic));
  assert.ok(consumptionProblem({...toxic,damageType:'Cura'}));
  assert.equal(consumptionProblem({...toxic,damageType:'Ácido'}),undefined);
  assert.ok(consumptionProblem({...item,description:'',consumption:'hp'}));
  assert.ok(consumptionProblem({...item,consumption:'hp',damageFormula:'0d4'}));
  assert.equal(consumptionProblem({...item,consumption:'mp',damageFormula:'5'}),undefined);
  assert.equal(consumptionProblem({...item,consumption:'plain',damageFormula:'erro'}),undefined);
});

test('preview uses chosen hero and resource without attack bonuses or charge',()=>{
  const c=campaignFixture();
  const hero=c.characters[0];
  const before=JSON.stringify(c);
  const stats=computeCharacterStats(hero,c);
  const preview=consumablePreview({...item,consumption:'mp',damageFormula:'1d6 + NIVEL'},hero,{...stats,damageBonusExtra:80},'FO');
  assert.equal(preview.effect,'+'+(hero.level+1)+'–'+(hero.level+6)+' FO');
  assert.equal(JSON.stringify(c),before);
});
