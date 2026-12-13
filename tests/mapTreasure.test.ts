import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {takeTreasure,treasureContents,preserveTreasure} from '../src/shared/collectTreasure';
import type {GmMapMarker} from '../src/shared/types';

function setup(){
  const c=campaignFixture(),hero=c.characters[0],m=c.maps.find(m=>m.id===c.activeMapId)!;
  hero.hp=10;hero.inventory=[];hero.gold=0;
  const item=c.compendium.items[0];
  const t=tokenFixture('bag',{type:'character',referenceId:hero.id});
  m.tokens=[t];
  const d:GmMapMarker={kind:'chest',x:3,y:3,id:'box',title:'Cofre',revealed:true,lootGold:12,
    lootItems:[{itemId:item.id,quantity:2},{itemId:item.id,quantity:3}]};
  m.gmMarkers=[d];
  const cmd={kind:'take' as const,itemId:item.id,expected:5,quantity:3};
  return {c,m,d,t,hero,cmd};
}

test('retirada parcial soma pilhas repetidas e um pedido antigo não esvazia um baú diferente',()=>{
  const {c,m,d,hero,cmd}=setup();
  const all={kind:'all' as const,contents:treasureContents(d)};
  const {state}=takeTreasure(c,m.id,d.id,hero.id,false,cmd);
  assert.equal(state.characters[0].inventory.reduce((n,i)=>n+i.quantity,0),3);
  assert.equal(state.maps.find(map=>map.id===m.id)?.gmMarkers?.[0].lootItems?.[0].quantity,2);
  assert.equal(takeTreasure(state,m.id,d.id,hero.id,false,cmd).state,state);
  assert.equal(takeTreasure(state,m.id,d.id,hero.id,false,all).state,state);
  const stale=structuredClone(c);
  stale.maps.find(map=>map.id===m.id)!.gmMarkers![0].title='Renomeado';
  const kept=preserveTreasure(state,stale).find(map=>map.id===m.id)!.gmMarkers![0];
  assert.equal(kept.title,'Renomeado');
  assert.equal(kept.lootItems?.[0].quantity,2);
  assert.equal(kept.lootGold,12);
});
test('o ouro pode ser retirado separadamente de um item inválido sem apagar o item',()=>{
  const {c,m,d,hero}=setup();
  d.revealed=false;d.visibleToCharacterIds=[hero.id];
  d.lootItems=[{itemId:'missing',quantity:1}];
  const {state,receipt}=takeTreasure(c,m.id,d.id,hero.id,false,{kind:'take',itemId:null,expected:12,quantity:12});
  assert.equal(state.characters[0].gold,12);
  assert.equal(receipt?.isSecret,true);
  assert.equal(state.maps.find(map=>map.id===m.id)?.gmMarkers?.[0].lootItems?.length,1);
});
test('só o mestre pode editar e nenhuma retirada inválida altera a mochila',()=>{
  const {c,m,d,hero,cmd,t}=setup();
  for(const quantity of [-1,0,NaN,1.5,6,Infinity])assert.equal(takeTreasure(c,m.id,d.id,hero.id,false,{...cmd,quantity}).state,c);
  assert.equal(takeTreasure(c,m.id,d.id,hero.id,false,{...cmd,kind:'set'}).state,c);
  t.x=20;
  assert.equal(takeTreasure(c,m.id,d.id,hero.id,false,cmd).state,c);
  const changed=takeTreasure(c,m.id,d.id,hero.id,true,{...cmd,kind:'set'}).state;
  assert.equal(changed.characters,c.characters);
  assert.equal(changed.maps.find(map=>map.id===m.id)?.gmMarkers?.[0].lootItems?.[0].quantity,3);
});
