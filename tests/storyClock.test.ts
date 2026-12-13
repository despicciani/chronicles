import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changeStoryClock} from '../src/shared/storyClock';
import {campaignFixture} from './fixtures';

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
