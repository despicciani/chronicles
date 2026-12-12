import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import {vaultStock,VAULT_ID,makeParcel,transferParcel,receiveStock} from '../src/shared/parcel';
import {mergeSheetChanges,describeSheetChanges} from '../src/shared/sheetPatch';

const actor={gm:false,playerId:'player-one'};
function prepare(){
  const c=campaignFixture();
  const [a,b]=c.characters;
  a.gold=28; b.gold=6;
  a.ownerPlayerId=actor.playerId;
  const [sword,potion,wand]=c.compendium.items;
  Object.assign(potion,{maxCharges:4,rechargeType:'consumable'});
  Object.assign(wand,{maxCharges:5,rechargeType:'long-rest'});
  a.inventory=[
    {id:'blade',itemId:sword.id,equipped:true,quantity:1,customNotes:'Marca sob o punho'},
    {id:'vial',itemId:potion.id,equipped:false,quantity:4,chargesRemaining:1},
    {id:'wand',itemId:wand.id,equipped:false,quantity:1,chargesRemaining:0}
  ];
  b.inventory=[{id:'other',itemId:sword.id,equipped:false,quantity:1}];
  const p=makeParcel(c,a,b.id,12,{blade:1,vial:2,wand:1});
  return {c,p,a,b};
}

test('Entrega conjunta preserva notas, cargas, equipamentos e saldos. A Crônica não publica as notas',()=>{
  const {c,p}=prepare();
  const copy=structuredClone(c);
  const next=transferParcel(c,p,actor);
  assert.deepEqual(c,copy);
  const [sender,target]=next.characters;
  assert.deepEqual([sender.gold,target.gold],[16,18]);
  assert.deepEqual(sender.inventory.map(i=>[i.quantity,i.chargesRemaining]),[[2,1]]);
  assert.equal(target.inventory.length,4);
  const [,blade,potion,wand]=target.inventory;
  assert.equal(blade.customNotes,'Marca sob o punho');
  assert.ok(!blade.equipped&&!blade.equippedSlot);
  assert.equal(wand.chargesRemaining,0);
  assert.deepEqual([potion.quantity,potion.chargesRemaining],[2,undefined]);
  assert.equal(next.combatLog?.at(-1)?.parcel?.items.length,3);
  assert.ok(!JSON.stringify(next.combatLog).includes('Marca sob o punho'));
  assert.throws(()=>transferParcel(next,p,actor),/registrada/);
});

test('Uma unidade de consumível aberta vai ao destino quando a pilha inteira é enviada',()=>{
  const {c,a,b}=prepare();
  const next=transferParcel(c,makeParcel(c,a,b.id,0,{vial:4}),actor);
  assert.equal(next.characters[1].inventory.at(-1)?.chargesRemaining,1);
  assert.equal(next.characters[0].inventory.length,2);
});

test('Entregas inválidas e desatualizadas falham sem alterar nenhuma ficha',()=>{
  const {c,p,a,b}=prepare();
  const original=structuredClone(c);
  for(const invalid of [{to:a.id},{to:'absent'},{from:b.id},{gold:NaN},{gold:-1},{gold:1.25},{gold:100},
    {balance:29},{lines:[...p.lines,p.lines[0]]},{lines:[{...p.lines[1],quantity:0}]},
    {lines:[{...p.lines[1],quantity:1.5}]},{gold:0,lines:[]}]){
    assert.throws(()=>transferParcel(c,{...p,...invalid},actor));
  }
  assert.throws(()=>transferParcel(c,p,{gm:false,playerId:'other'}));
  assert.deepEqual(c,original);
  a.inventory[2].chargesRemaining=1;
  assert.throws(()=>transferParcel(c,p,actor),/mochila/);
  assert.equal(b.inventory.length,1);
  assert.equal(a.gold,28);
});

test('Somente o mestre pode despachar de uma ficha com 0 PV. Também pode enviar só ouro',()=>{
  const {c,a,b}=prepare();
  a.hp=0;
  const p=makeParcel(c,a,b.id,28,{});
  assert.throws(()=>transferParcel(c,p,actor),/0 PV/);
  const [sender,target]=transferParcel(c,p,{gm:true}).characters;
  assert.deepEqual([sender.gold,target.gold],[0,34]);
});

test('Mochila editada enquanto chega uma entrega preserva o saque e não recria o item enviado',()=>{
  const {c,p}=prepare();
  const edited=structuredClone(c.characters);
  edited[0].inventory[0].customNotes='Nova nota';
  edited[1].inventory[0].customNotes='Recebi de um amigo';
  const live=transferParcel(c,p,actor);
  const [a,b]=mergeSheetChanges(live.characters,edited,describeSheetChanges(c.characters,edited),true);
  assert.ok(!a.inventory.some(i=>i.id==='blade'));
  assert.equal(b.inventory.length,4);
  assert.equal(b.inventory[0].customNotes,'Recebi de um amigo');
});

test('Estoque comum agrupa sem sobrescrever peças equipadas ou anotadas',()=>{
  const {a,b}=prepare();
  const entry={...b.inventory[0],id:'new',quantity:5};
  assert.equal(receiveStock(a.inventory,entry).length,4);
  assert.equal(receiveStock(b.inventory,entry)[0].quantity,6);
});

test('Baú mantém o ouro e as pistas antigas e protege a distribuição',()=>{
  const {c,a,b}=prepare();
  c.groupTreasury.gold=20;
  const deposit=makeParcel(c,a,VAULT_ID,8,{blade:1,vial:2});
  const saved=transferParcel(c,deposit,actor);
  const vault=vaultStock(saved);
  assert.deepEqual(saved.groupTreasury.items,c.groupTreasury.items);
  assert.deepEqual([vault.gold,saved.characters[0].gold],[28,20]);
  assert.equal(vault.inventory[0].equipped,false);
  assert.equal(vault.inventory[0].customNotes,a.inventory[0].customNotes);
  const withdraw=makeParcel(saved,vault,b.id,7,{[vault.inventory[0].id]:1});
  assert.throws(()=>transferParcel(saved,withdraw,actor),/controla/);
  assert.throws(()=>transferParcel(saved,{...withdraw,to:a.id},actor),/mestre/);
  const distributed=transferParcel(saved,withdraw,{gm:true});
  assert.equal(distributed.characters[1].gold,13);
  assert.equal(distributed.groupTreasury.gold,21);
  assert.equal(distributed.characters[1].inventory.at(-1)?.customNotes,a.inventory[0].customNotes);
  assert.throws(()=>transferParcel(distributed,withdraw,{gm:true}),/mudou/);
});

test('Retirada concorrente nunca duplica o último lote e o saldo',()=>{
  const {c,a}=prepare();
  const saved=transferParcel(c,makeParcel(c,a,VAULT_ID,10,{wand:1}),actor);
  saved.groupTreasury.unlocked=true;
  const vault=vaultStock(saved);
  const take=()=>makeParcel(saved,vault,a.id,10,{[vault.inventory[0].id]:1});
  const after=transferParcel(saved,take(),actor);
  assert.equal(after.characters[0].inventory.at(-1)?.chargesRemaining,0);
  assert.equal(after.characters[0].gold,a.gold);
  assert.equal(vaultStock(after).inventory.length,0);
  assert.throws(()=>transferParcel(after,take(),actor),/mudou/);
});
