import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeCharacterStats, evaluateFormula, validDiceFormula } from '../src/shared/rulesEngine';
import { abilityDamagePreview, damagePreview, families, inventoryCategory, isMagical, weaponAttackFormula, weaponAccess } from '../src/shared/weaponRules';
import { DND5E_CLASSIC_CLASSES, DND5E_CLASSIC_ITEMS } from '../src/shared/dnd5ePack';
import { needsTrainingReview } from '../src/shared/weaponRules';
import { campaignFixture } from './fixtures';

test('group, family and property each grant training, independently of equipment availability', () => {
  const c = campaignFixture(), h = c.characters[0], book = c.compendium;
  const item = book.items[0], cls = book.classes.find(x=>x.id===h.classId)!;
  book.weaponFamilies = ['Foices de Corrente'];
  item.weapon = {group:'Marcial',family:'Foices de Corrente',properties:['Alcance']};
  h.inventory = [{id:'foice',itemId:item.id,quantity:1,equipped:true}];
  assert.ok(families(book).includes(item.weapon.family));
  for (const grant of ['grupo:Marcial','família:Foices de Corrente','propriedade:Alcance']) {
    cls.weaponTraining = [grant];
    assert.deepEqual(weaponAccess(h,item.id,book), {blocked:undefined,untrained:false});
  }
  cls.weaponTraining = [];
  assert.equal(weaponAccess(h,item.id,book).untrained,true);
  h.inventory[0].equipped = false;
  assert.ok(weaponAccess(h,item.id,book).blocked);
  assert.equal(weaponAccess(h,item.id,book).untrained,true);
  cls.weaponTraining = ['família:Foices de Corrente'];
  assert.equal(weaponAccess(h,item.id,book).untrained,false);
  cls.weaponTraining = [];
  h.inventory[0].equipped = true;
  assert.equal(weaponAccess(h,item.id,book).blocked,undefined);
  item.id = h.inventory[0].itemId = 'legacy';
  delete item.weapon;
  assert.deepEqual(weaponAccess(h,item.id,book), {blocked:undefined,untrained:false});
  assert.deepEqual(weaponAccess(h,undefined,book), {blocked:undefined,untrained:false});
});

test('a magical item keeps its use category and a damage preview includes only unconditional bonuses', () => {
  const c = campaignFixture(), h = c.characters[0];
  for (const [id,category] of [['item-cajado-arcano','Arma'],['item-anel-protecao','Acessório']]) {
    const item = c.compendium.items.find(i=>i.id===id)!;
    assert.equal(isMagical(item),true);
    assert.equal(inventoryCategory(item),category);
  }
  const stats = computeCharacterStats(h,c);
  stats.damageBonusExtra = 0; stats.damageDiceBonuses = [];
  const attack = {damageFormula:'1d8 + 3',damageType:'cortante',notes:'+1d4 contra mortos-vivos'};
  assert.equal(damagePreview(attack,stats,h).label,'4–11 cortante');
  stats.damageBonusExtra = -1; stats.damageDiceBonuses = ['2d4'];
  assert.equal(damagePreview(attack,stats,h).label,'5–18 cortante');
});

test('opening the attack fixes proficiency and keeps the half-level contribution', () => {
  const c = campaignFixture(), hero = c.characters[0], stats = computeCharacterStats(hero,c);
  stats.proficiencyBonus = 3; stats.halfLevelBonus = 2;
  const open = weaponAttackFormula('1d20 + @prof',stats,hero,true);
  assert.equal(open,'1d20 + 5 - 3');
  assert.equal(weaponAttackFormula('1d20 + @prof',stats,hero,false),'1d20 + 5');
});

test('a flat weapon formula does not lose proficiency twice and save spells describe their outcome', () => {
  const c = campaignFixture(), h = c.characters[0], stats = computeCharacterStats(h,c);
  assert.equal(weaponAttackFormula('1d20 + 3', stats, h, true), '1d20 + 3');
  stats.damageBonusExtra = 0; stats.damageDiceBonuses = [];
  stats.damageBonusExtra = 3; stats.damageDiceBonuses = ['1d4'];
  const preview = abilityDamagePreview({damageFormula:'8d6',damageType:'Fogo',saveSkillId:'ref'},stats,h);
  assert.equal(preview?.label,'8–48 Fogo · Salvaguarda');
  assert.match(preview!.formula,/Metade/);
});

test('modifiers before a d20 retain advantage and a natural critical', t => {
  t.mock.method(Math, 'random', () => 0.99);
  for (const formula of ['1d20+3','3+1d20']) {
    const roll = evaluateFormula(formula, undefined, undefined, {advantageMode:'advantage'});
    assert.deepEqual([roll.total, roll.rolledDice.length, roll.d20Natural, roll.isCrit], [23,2,20,true]);
  }
  for (const formula of ['2d6*2','1d6+2.5','1d20garbage','2d6+']) assert.equal(validDiceFormula(formula),false);
  assert.equal(validDiceFormula('1d20 + FOR + @prof'),true);
});

test('the original bard recognizes its rapier and loses proficiency with a greatsword', () => {
  const c=campaignFixture(), h=c.characters[0];
  const bard=DND5E_CLASSIC_CLASSES.find(cls=>cls.proficiencies.includes('Rapieiras') && cls.proficiencies.includes('Instrumentos Musicais'))!;
  h.classId=bard.id;
  c.compendium.classes=[bard];
  c.compendium.items=DND5E_CLASSIC_ITEMS;
  assert.equal(needsTrainingReview(bard),false);
  for (const [id,untrained] of [['dnd-item-rapieira',false],['dnd-item-espada-grande',true]] as const) {
    h.inventory=[{id:'test',itemId:id,quantity:1,equipped:true}];
    assert.deepEqual(weaponAccess(h,id,c.compendium),{blocked:undefined,untrained});
  }
  assert.equal(needsTrainingReview({...bard,proficiencies:['Armas da Ordem da Cinza']}),true);
});
