import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture} from './fixtures';
import {routeVisible,validRoute,maxStops,routeMeasures,routeLabels} from '../src/shared/mapRoute';

test('Uma trilha só admite de 2 a 12 casas distintas dentro do mapa',()=>{
  const map={...campaignFixture().maps[0],gridWidth:20,gridHeight:10};
  const path=Array.from({length:maxStops},(_,x)=>({x,y:0}));
  assert.ok(validRoute(map,path));
  for(const bad of [null,[],[path[0]],[...path,{x:13,y:0}],[path[0],path[1],path[0]],
    ...[null,{x:-1,y:0},{x:1.5,y:2},{x:20,y:0},{x:0,y:10}].map(p=>[path[0],p])]){
    assert.equal(validRoute(map,bad),false);
  }
});

test('Névoa e luz precisam liberar todo o caminho nos dois sentidos',()=>{
  const points=[{x:0,y:0},{x:3,y:1},{x:3,y:3}];
  const cells=['0,0','1,0','2,1','3,1','3,2','3,3'];
  const all=new Set(cells);
  for(const path of [points,[...points].reverse()]){
    assert.ok(routeVisible(path,all,all));
    for(const cell of cells){
      const partial=new Set(all);
      partial.delete(cell);
      assert.equal(routeVisible(path,partial,all),false);
      assert.equal(routeVisible(path,all,partial),false);
    }
  }
  assert.equal(routeVisible([points[0]],new Set(),null),false);
  assert.ok(routeVisible([{x:0,y:0},{x:2,y:2}],null,new Set(['0,0','1,1','2,2'])));
});

test('Trilha mede diagonais, escala e total nos dois sentidos',()=>{
  const path=[{x:0,y:0},{x:3,y:3},{x:3,y:5}];
  assert.deepEqual(routeMeasures(path,1.5).map(s=>[s.meters,s.total]),[[0,0],[4.5,4.5],[3,7.5]]);
  assert.deepEqual(routeMeasures([...path].reverse(),1).map(s=>s.total),[0,2,5]);
  assert.equal(routeMeasures(path,0).at(-1)?.total,7.5);
});

test('Distâncias preservam paradas próximas e evitam sobreposição em cruzamentos',()=>{
  assert.deepEqual(routeLabels([{x:0,y:0},{x:1,y:0}],48,1.5),[]);
  const labels=routeLabels([{x:0,y:0},{x:4,y:4},{x:0,y:4},{x:4,y:0}],48,1.5);
  assert.equal(labels.length,2);
  assert.equal(labels[0].text,'6 m');
  assert.ok(Math.abs(labels[0].y-labels[1].y)>=24);
});
