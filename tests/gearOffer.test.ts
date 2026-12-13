import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import {tryOn,compareEquipment} from '../src/shared/equipmentChange';
import {collectTreasure} from '../src/shared/collectTreasure';
import {claimLoot} from '../src/shared/lootClaims';
import {deductChargedInventoryItem} from '../src/shared/abilityResources';

function setup(){
  const c=campaignFixture(),hero=c.characters[0],map=c.maps[0];
  hero.hp=10;
  const item=c.compendium.items[0];
  item.type='Arma';item.slot='mainHand';item.maxCharges=3;item.rechargeType='short-rest';
  hero.inventory=[];
  const lot={id:'pair',quantity:2,itemId:item.id};
  c.activeLootChest={id:'sun',open:true,title:'Tesouro',gold:0,items:[lot]};
  map.gmMarkers=[{id:'sun',title:'Tesouro',kind:'chest',revealed:true,x:1,y:1,lootItems:[lot],lootGold:5}];
  const chest=()=>claimLoot(c,{chestId:'sun',kind:'item',itemId:'pair'},hero.id);
  const marker=()=>collectTreasure(c,map.id,'sun',hero.id,true);
  return {c,hero,item,lot,marker,chest};
}
test('map and chest copies have independent counters and ids, including reused chest ids',()=>{
  const {hero,c,item,chest,marker}=setup();
  hero.inventory=[{id:'loot-sun-pair-0',itemId:item.id,equipped:false,quantity:1,chargesRemaining:0}];
  for(const take of [chest,marker]){
    const h=take().characters[0];
    assert.equal(h.inventory.length,3);
    assert.equal(new Set(h.inventory.map(e=>e.id)).size,3);
    const spent=deductChargedInventoryItem(h,h.inventory[1].id,c.compendium.items);
    assert.deepEqual(spent.map(e=>e.chargesRemaining??item.maxCharges),[0,2,3]);
    assert.equal(hero.inventory.length,1);
  }
});
test('invalid loot keeps the marker, gold, and inventory intact',()=>{
  const {c,lot,marker,chest}=setup();
  for(const n of [0,1.5,-1,10001]){
    lot.quantity=n;assert.equal(marker(),c);assert.equal(chest(),c);
  }
  lot.quantity=2;lot.itemId='missing';
  assert.equal(marker(),c);assert.equal(chest(),c);
});
test('comparison respects vault charges and real copies stay unchanged',()=>{
  const {hero,c,item}=setup();
  hero.inventory=[{id:'preview-'+item.id,itemId:item.id,quantity:1,equipped:true,chargesRemaining:2}];
  const before=JSON.stringify(hero);
  const sample=tryOn(hero,item,0)!;
  const v=compareEquipment(sample.hero,c,sample.id)!;
  assert.equal(v.current?.charges,'2/3 cargas');
  assert.equal(v.future?.charges,'0/3 cargas');
  assert.equal(v.future?.recharge,'Descanso curto');
  assert.equal(JSON.stringify(hero),before);
  assert.equal(tryOn(hero,{...item,type:'Carta'}),undefined);
});
test('consumable charges roll over to the next unit in a stack',()=>{
  const {c,item,chest,marker}=setup();
  item.rechargeType='consumable';item.maxCharges=1;
  for(const take of [marker,chest]){
    const h=take().characters[0];
    assert.equal(h.inventory.length,1);
    const spent=deductChargedInventoryItem(h,h.inventory[0].id,c.compendium.items);
    assert.equal(spent[0].quantity,1);assert.equal(spent[0].chargesRemaining,1);
  }
});
