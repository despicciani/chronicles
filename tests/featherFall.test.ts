import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {heroFallOrigin,fallTarget,fallDice,fallRoll,featherChoice,landWithFeather,fallQueueView,featherOptions} from '../src/shared/featherFall';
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
test('trocar a criatura de uma miniatura invalida a queda e preserva os recursos do aliado',()=>{
  const {c,m,p,ally}=setup();
  p.heightMeters=6;
  p.diceCount=2;
  const t=m.tokens[0];
  p.originalTarget={type:t.type,referenceId:t.referenceId};
  t.x+=1;
  assert.equal(fallTarget(c,p),t);
  assert.ok(featherChoice(c,p,ally.id));
  t.referenceId=ally.id;
  assert.equal(fallTarget(c,p),undefined);
  assert.equal(landWithFeather(c,p,ally.id),c);
  const npc={...p,characterId:undefined,originalTarget:{type:'npc' as const,referenceId:'npc-a'}};
  t.type='npc';
  t.referenceId='npc-a';
  assert.equal(fallTarget(c,npc),t);
  t.referenceId='npc-b';
  assert.equal(fallTarget(c,npc),undefined);
  assert.equal(fallTarget(c,{...npc,mapId:'another'}),undefined);
});

test('queda calcula os dados pela altura original e limita o total a vinte dados',()=>{
  const {c,p}=setup();
  assert.deepEqual([NaN,-1,0,2.9,3,5.9,6,60,120].map(fallDice),[0,0,0,0,1,1,2,20,20]);
  const roll=fallRoll(c,{...p,heightMeters:9,diceCount:8},'gm');
  assert.equal(roll.rolledDice?.length,3);
  assert.equal(roll.total,roll.rolledDice?.reduce((sum,d)=>sum+d.value,0));
  assert.equal(roll.damageTotal,roll.total);
  assert.equal(roll.applied,true);
});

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

test('só o mestre vê as próximas quedas e o histórico não é alterado',()=>{
  const {p}=setup();
  const queue=[p,...Array.from({length:4},(_,i)=>({...p,id:String(i),name:'Oculto '+i}))];
  const gm=fallQueueView(queue,true)!;
  assert.deepEqual(gm.upcoming?.map(n=>n.name),['Oculto 0','Oculto 1','Oculto 2']);
  assert.equal(gm.queueCount,5);
  const player=fallQueueView([gm,...queue.slice(1)],false)!;
  assert.equal(player.upcoming,undefined);
  assert.equal(player.queueCount,5);
  assert.equal(p.upcoming,undefined);
  assert.equal(fallQueueView([],true),null);
});

test('o custo e o alcance de Queda Suave são reavaliados sem gastar recursos',()=>{
  const {c,p,hero,ally}=setup();
  hero.mp=1;
  const list=featherOptions(c,p);
  assert.equal(list[0].self,true);
  assert.equal(list[0].distance,0);
  assert.ok(list[0].blocked);
  assert.equal(list[1].hero.id,ally.id);
  assert.ok(list[1].distance>18);
  assert.match(list[1].blocked||'',/Fora de alcance/);
  assert.equal(landWithFeather(c,p,hero.id),c);
  hero.mp=2;
  assert.equal(featherChoice(c,p,hero.id)?.blocked,undefined);
  assert.equal(hero.mp,2);
});

test('Queda Suave usa a distância da técnica e mantém 18 m para fichas antigas',()=>{
  const {c,p,ally,hero}=setup();
  const ability=ally.customAbilities[0];
  ability.range='30 metros';
  assert.ok(featherChoice(c,p,ally.id));
  p.heightMeters=9;
  ability.range='6 m';
  assert.equal(landWithFeather(c,p,ally.id),c);
  ability.range='9,5 m';
  assert.ok(featherChoice(c,p,ally.id));
  ability.range='';
  assert.equal(featherChoice(c,p,ally.id)?.limit,18);
  p.heightMeters=0;
  ability.range='Pessoal';
  hero.customAbilities[0].range='Pessoal';
  assert.equal(featherChoice(c,p,ally.id),undefined);
  assert.ok(featherChoice(c,p,hero.id));
});

test('A altura do herói respeita o mapa do jogador enquanto o mestre consulta outro mapa',()=>{
  const {c,m,hero}=setup();
  const copy={...m,id:'copy',tokens:m.tokens.map(t=>({...t,elevationMeters:12}))};
  c.maps=[copy,m];
  c.activeMapId=copy.id;
  c.settings.mapViewMode='gm-peek';
  c.settings.playerVisibleMapId=m.id;
  assert.equal(heroFallOrigin(c,hero.id)?.token.elevationMeters,0);
  c.settings.mapViewMode='token-map';
  hero.tokenMapId=m.id;
  assert.equal(heroFallOrigin(c,hero.id)?.mapId,m.id);
  c.settings.mapViewMode='follow-gm';
  assert.equal(heroFallOrigin(c,hero.id)?.token.elevationMeters,12);
});
