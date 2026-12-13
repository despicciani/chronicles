import {test} from 'node:test';
import assert from 'node:assert/strict';
import {terrainReaction,tokenCells} from '../src/shared/terrainReaction';
import {tokenFixture} from './fixtures';

test('electricity only follows visible orthogonal water, once per grounded creature',()=>{
  const map={elementalSurfaces:{'1,0':'water','2,0':'water','3,0':'water','4,1':'water'} as const,
    tokens:[tokenFixture('giant',{x:0,y:0,size:2}),tokenFixture('other',{x:3,y:0}),
      tokenFixture('bird',{x:1,y:0,elevationMeters:1}),tokenFixture('spy',{x:1,y:0,isHidden:true}),
      tokenFixture('diagonal',{x:4,y:1}),tokenFixture('down',{x:1,y:0,hp:0})]};
  const seeds=tokenCells(map.tokens[0]);
  const full=terrainReaction(map,seeds,'Raio');
  assert.equal(full?.combo.affectedCells.length,3);
  assert.deepEqual(full?.tokens.map(t=>t.id),['giant','other']);
  assert.deepEqual(terrainReaction(map,seeds,'Raio',k=>k!=='2,0')?.tokens.map(t=>t.id),['giant']);
  assert.equal(terrainReaction(map,seeds,'Raio',()=>false),undefined);
});

test('ice, steam and burning acid predictions respect replacement terrain without changing the map',()=>{
  const map={elementalSurfaces:{'0,0':'water'} as const,tokens:[]};
  const origin=[{x:0,y:0}];
  const predict=(damage:string,paint?:'ice'|'acid'|'fire')=>terrainReaction(map,origin,damage,undefined,paint)?.combo;
  assert.equal(predict('Frio')?.nextSurface,'ice');
  assert.equal(predict('Fogo','ice')?.nextSurface,'water');
  assert.equal(predict('Fogo','acid')?.nextSurface,'fire');
  assert.equal(predict('Elétrico','fire'),undefined);
  assert.equal(predict('Cura'),undefined);
  assert.equal(map.elementalSurfaces['0,0'],'water');
});
