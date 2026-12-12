import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {featherChoice,landWithFeather} from '../src/shared/featherFall';
import type {FallDamagePrompt} from '../src/shared/types';

function setup(){
  const c=campaignFixture();
  const m=c.maps.find(map=>map.id===c.activeMapId)!;
  const [hero,ally]=c.characters;
  for(const h of [hero,ally]){
    h.hp=10;h.mp=4;h.activeConditionIds=[];h.knownAbilityIds=[];
    h.customAbilities=[{id:'rescue',name:'Queda Suave',actionType:'Reação',range:'18 m',rarity:'comum',costMp:2,description:'Pousar'}];
  }
  m.tokens=[hero,ally].map((h,i)=>tokenFixture('fall-'+i,{referenceId:h.id,type:'character',x:2+i,faction:'ally',elevationMeters:0}));
  const p:FallDamagePrompt={id:'test',mapId:m.id,tokenId:m.tokens[0].id,name:hero.name,color:'#fff',heightMeters:24,
    characterId:hero.id,diceCount:8,canFeatherFall:true,featherCasters:[hero,ally].map(({id,name})=>({id,name}))};
  return {c,m,p,hero,ally};
}
test('Queda Suave acompanha o próprio herói acima de 18 m e mede aliados em três dimensões',()=>{
  const {c,m,p,hero,ally}=setup();
  assert.ok(featherChoice(c,p,hero.id));
  assert.equal(featherChoice(c,p,ally.id),undefined);
  m.tokens[1].elevationMeters=18;
  assert.ok(featherChoice(c,p,ally.id));
  m.tokens[1].faction='enemy';
  assert.equal(featherChoice(c,p,ally.id),undefined);
});
test('Pouso cobra o recurso certo só uma vez e exige um aliado apto',()=>{
  const {c,p,ally}=setup();
  p.heightMeters=9;
  ally.customAbilities[0].costResourceId='hp';
  ally.hp=2;
  assert.equal(landWithFeather(c,p,ally.id),c);
  ally.hp=3;
  ally.activeConditionIds=['cond-atordoado'];
  assert.equal(landWithFeather(c,p,ally.id),c);
  ally.activeConditionIds=[];
  const result=landWithFeather(c,p,ally.id);
  assert.deepEqual([result.characters[1].hp,result.characters[1].mp],[1,4]);
  assert.equal(result.characters[0].hp,10);
  assert.equal(landWithFeather(result,p,ally.id),result);
});
