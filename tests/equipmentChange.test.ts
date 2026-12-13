import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import {changeEquipment,compareEquipment} from '../src/shared/equipmentChange';

function setup(){
  const c=campaignFixture(),hero=c.characters[0];
  const items=c.compendium.items;
  const template=items[0];
  items.push({...template,id:'helm',type:'Armadura',slot:'head',modifiers:[{target:'maxHp',value:5}]},
    {...template,id:'circlet',type:'Acessório',slot:'head',modifiers:[{target:'maxMp',value:3}]});
  hero.inventory=[{id:'a',itemId:'helm',equipped:true,quantity:1},{id:'b',itemId:'circlet',equipped:false,quantity:1}];
  return {hero,c,items};
}
test('preview computes net changes and follows the same slot replacement as drag without writing to the sheet',()=>{
  const {hero,c,items}=setup();
  const snapshot=JSON.stringify(c);
  const v=compareEquipment(hero,c,'b')!;
  assert.equal(v.changes.some(x=>x.label==='PV máximos'&&x.to-x.from===-5),true);
  assert.equal(v.changes.some(x=>x.label==='PM máximos'&&x.to-x.from===3),true);
  const equipped=changeEquipment(hero,items,'b','head');
  assert.deepEqual(equipped.inventory.map(x=>x.equipped),[false,true]);
  assert.equal(changeEquipment(equipped,items,'b','head'),equipped);
  assert.equal(changeEquipment(hero,items,'b','ring'),hero);
  assert.equal(compareEquipment(equipped,c,'b')!.future,undefined);
  assert.equal(JSON.stringify(c),snapshot);
});
test('legacy explicit slots, second equipped copy and invalid items',()=>{
  const {hero,c,items}=setup();
  hero.customAttacks=[{id:'one',name:'Eco',weaponItemId:'helm',attackBonusFormula:'1d20',damageFormula:'1',damageType:'Frio',range:'1m',rarity:'comum'}];
  hero.inventory.push({...hero.inventory[0],id:'other',equippedSlot:'ring'});
  assert.deepEqual(compareEquipment(hero,c,'b')!.linked,[]);
  hero.inventory.pop();
  assert.deepEqual(compareEquipment(hero,c,'b')!.linked,[{name:'Eco',enabled:false}]);
  const entry=items.find(i=>i.id==='circlet')!;
  entry.type='Carta';
  assert.equal(changeEquipment(hero,items,'b'),hero);
  entry.type='Consumível';
  assert.equal(changeEquipment(hero,items,'b'),hero);
  assert.equal(compareEquipment(hero,c,'unknown'),undefined);
});
