import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RoomMusic,loopPosition} from '../src/shared/roomMusic';

test('a música de entrada acompanha o tempo da sala, sem dados de anúncio ou efeitos',()=>{
  const score=new RoomMusic();
  assert.equal(score.read(),null);
  const hero={name:'Tema: Lyra',presetKey:'custom',customUrl:'/uploads/lyra.ogg',characterColor:'red'};
  score.start('a',hero,250);
  const returned=score.read(1250)!;
  assert.deepEqual(returned,{id:'a',name:hero.name,presetKey:'custom',customUrl:hero.customUrl,elapsedMs:1000});
  returned.name='editado';
  assert.equal(score.read(2250)?.name,hero.name);
  score.start('b',hero,2300);
  assert.equal(score.read(2301)?.elapsedMs,1);
  score.clear();
  assert.equal(score.read(),null);
});
test('a retomada usa a posição dentro do loop sem ultrapassar a duração',()=>{
  assert.equal(loopPosition(65500,16),1.5);
  assert.equal(loopPosition(32000,16),0);
  for(const n of [NaN,Infinity,0,-1])assert.equal(loopPosition(2500,n),0);
});
