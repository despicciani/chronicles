import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changeStoryClock,roundClocks} from '../src/shared/storyClock';
import {campaignFixture,tokenFixture} from './fixtures';

test('Três relógios por mapa, com títulos únicos e progresso independente',()=>{
  let c=campaignFixture();
  const [a,b]=c.maps;
  const create=(title:string,mapId=a.id)=>changeStoryClock(c,{kind:'clock',mapId,title,steps:4,tone:'goal'},()=>title+mapId);
  c=create('Guarda');
  assert.throws(()=>create(' guarda '),/nome/);
  c=create('Ritual');
  c=create('Chuva');
  assert.throws(()=>create('Fogo'),/três/);
  c=create('Guarda',b.id);
  const id=c.storyClocks![0].id;
  const next=changeStoryClock(c,{kind:'tick',id,revision:0,delta:1},()=>id);
  assert.deepEqual(next.storyClocks!.map(t=>t.filled),[1,0,0,0]);
  assert.throws(()=>changeStoryClock(next,{kind:'tick',id,revision:0,delta:'remove'},()=>id));
  assert.equal(c.storyClocks![0].filled,0);
});

test('Relógio antigo aceita uma revisão inicial e só reinicia com confirmação atual',()=>{
  const c=campaignFixture(),id='old';
  c.storyClocks=[{id,title:'Portão',steps:4,filled:3,mapId:c.activeMapId}];
  const full=changeStoryClock(c,{kind:'tick',id,delta:1,revision:0},()=>id);
  assert.equal(full.storyClocks![0].filled,4);
  assert.equal(changeStoryClock(full,{kind:'tick',id,delta:1,revision:1},()=>id),full);
  assert.throws(()=>changeStoryClock(full,{kind:'tick',id,delta:'reset',revision:0},()=>id));
  const reset=changeStoryClock(full,{kind:'tick',id,delta:'reset',revision:1},()=>id);
  assert.equal(reset.storyClocks![0].filled,0);
  assert.equal(changeStoryClock(reset,{kind:'tick',id,delta:'remove',revision:2},()=>id).storyClocks!.length,0);
});

test('Somente uma rodada inédita do mapa ativo avança os relógios automáticos',()=>{
  const c=campaignFixture();
  const actor={...tokenFixture('a'),type:'monster' as const,initiative:9,speedMeters:6,remainingMoveMeters:6,
    actionAvailable:true,bonusActionAvailable:true,reactionAvailable:true,effects:[]};
  c.combat={active:true,round:1,currentTurnIndex:0,openingId:'one',combatants:[actor]};
  const mapId=c.activeMapId;
  const other=c.maps.find(m=>m.id!==mapId)!.id;
  const base={id:'a',mapId,title:'Cerco',steps:4,filled:1,automatic:true};
  c.storyClocks=[base,{...base,id:'b',automatic:false},{...base,id:'c',mapId:other},{...base,id:'d',filled:4}];
  const next={...c,combat:{...c.combat,round:2}};
  assert.equal(roundClocks(c,c),c.storyClocks);
  assert.equal(roundClocks(c,{...next,activeMapId:other}),c.storyClocks);
  assert.equal(roundClocks({...c,combat:{...c.combat,revisitedTurns:['2/a']}},next),c.storyClocks);
  const clocks=roundClocks(c,next)!;
  assert.deepEqual(clocks.map(t=>t.filled),[2,1,1,4]);
  assert.equal(clocks[0].revision,1);
  assert.equal(roundClocks({...c,storyClocks:clocks},next),clocks);
  const newFight={...c,combat:{...c.combat,openingId:'two'}};
  newFight.storyClocks=roundClocks({...next,storyClocks:clocks},newFight);
  assert.equal(newFight.storyClocks![0].filled,2);
  assert.equal(roundClocks(newFight,{...newFight,combat:{...newFight.combat,round:2}})![0].filled,3);
});

test('Ativar ou pausar o avanço por rodada preserva a etapa e invalida comandos antigos',()=>{
  const c=campaignFixture(),id='ritual';
  c.storyClocks=[{id,mapId:c.activeMapId,title:'Ritual',steps:6,filled:3}];
  const on=changeStoryClock(c,{kind:'tick',id,revision:0,delta:'auto'},()=>id);
  assert.equal(on.storyClocks![0].automatic,true);
  assert.throws(()=>changeStoryClock(on,{kind:'tick',id,revision:0,delta:1},()=>id));
  const off=changeStoryClock(on,{kind:'tick',id,revision:1,delta:'manual'},()=>id);
  assert.equal(off.storyClocks![0].automatic,false);
  assert.equal(off.storyClocks![0].filled,3);
});
