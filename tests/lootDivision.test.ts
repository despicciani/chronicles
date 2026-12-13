import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture} from './fixtures';
import {claimLoot,evenShares,personalLoot,type LootClaim} from '../src/shared/lootClaims';

function setup(){
  const c=campaignFixture();
  c.characters=c.characters.slice(0,2).map(h=>({...h,gold:0,inventory:[]}));
  const [a,b]=c.characters;
  const item=c.compendium.items[0];
  item.maxCharges=undefined;
  c.activeLootChest={id:'cache',open:true,title:'Baú',gold:7,items:[{id:'lot',itemId:item.id,quantity:5}]};
  const plan:LootClaim={kind:'assign',chestId:'cache',itemId:'lot',expected:5,definitionId:item.id,shares:[
    {heroId:a.id,quantity:1},{heroId:b.id,quantity:2}]};
  return {c,a,b,plan};
}
test('only the GM can assign and every share must be valid before granting any',()=>{
  const {c,a,b,plan}=setup();
  const old=JSON.stringify(c);
  assert.equal(claimLoot(c,plan,a.id),c);
  for(const share of [{heroId:b.id,quantity:5},{heroId:b.id,quantity:0},{heroId:b.id,quantity:-1},
    {heroId:b.id,quantity:0.5},{heroId:'missing',quantity:1},{heroId:a.id,quantity:1}]){
    assert.equal(claimLoot(c,{...plan,shares:[plan.shares[0],share]},undefined,true),c);
  }
  assert.equal(claimLoot(c,{...plan,definitionId:'other'},undefined,true),c);
  assert.equal(claimLoot(c,{...plan,expected:4},undefined,true),c);
  assert.equal(claimLoot(c,{...plan,shares:[]},undefined,true),c);
  assert.equal(JSON.stringify(c),old);
});
test('a fresh remainder cannot be picked up by a stale click and totals track each hero',()=>{
  const {c,a,b,plan}=setup();
  const first=claimLoot(c,plan,undefined,true);
  const chest=first.activeLootChest!;
  assert.equal(chest.items.length,2);
  assert.equal(chest.items[1].quantity,2);
  assert.equal(chest.items[0].quantity,3);
  assert.equal(claimLoot(first,plan,undefined,true),first);
  const stale:LootClaim={kind:'item',chestId:'cache',itemId:'lot'};
  assert.equal(claimLoot(first,stale,b.id),first);
  const winner=claimLoot(c,stale,b.id);
  assert.equal(claimLoot(winner,plan,undefined,true),winner);
  const second=claimLoot(first,{...stale,itemId:chest.items[1].id},a.id);
  assert.deepEqual(second.characters.map(h=>h.inventory[0].quantity),[3,2]);
  const gold=claimLoot(second,{kind:'split',chestId:'cache'});
  assert.deepEqual(gold.characters.map(h=>h.gold),[4,3]);
  assert.deepEqual(personalLoot(gold.activeLootChest!,a.id).map(r=>r.quantity),[3,4]);
  assert.deepEqual(personalLoot(gold.activeLootChest!,b.id).map(r=>r.quantity),[2,3]);
  assert.ok(gold.combatLog);
  assert.equal(new Set(gold.combatLog.slice(-3).map(r=>r.id)).size,3);
});
test('small quantities follow the displayed order and gold exclusions only apply to coins',()=>{
  const {c,a,b,plan}=setup();
  c.activeLootChest!.recipientIds=[b.id];
  assert.deepEqual(evenShares([b.id,a.id],1),[{heroId:b.id,quantity:1}]);
  const split=claimLoot(claimLoot(c,plan,undefined,true),{kind:'split',chestId:'cache'});
  assert.deepEqual(split.characters.map(h=>h.gold),[0,7]);
  assert.equal(personalLoot(split.activeLootChest!,a.id).length,1);
  assert.equal(personalLoot(split.activeLootChest!,b.id).length,2);
});
