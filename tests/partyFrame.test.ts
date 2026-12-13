import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture,tokenFixture} from './fixtures';
import {partyFrame} from '../src/components/stage/partyFrame';

const map={...campaignFixture().maps[0],gridWidth:50,gridHeight:30,gridSizePx:50};
const view={width:1220,height:810};
test('Enquadramento usa o tamanho completo das miniaturas e respeita a altura útil',()=>{
  const a=tokenFixture('a',{x:3,y:1,size:1}),b=tokenFixture('b',{x:13,y:18,size:2});
  assert.deepEqual(partyFrame(map,[a,b],view),{zoom:.5,pan:{x:400,y:113},clipped:false});
  assert.equal(partyFrame(map,[a],view)?.zoom,1.5);
  assert.equal(partyFrame(map,[],view),undefined);
});
test('Grupo maior que a tela avisa sobre o limite de zoom',()=>{
  const result=partyFrame({...map,gridWidth:500},[tokenFixture('a',{x:1}),tokenFixture('b',{x:490})],view);
  assert.equal(result?.clipped,true);
  assert.equal(result?.zoom,.1);
});
