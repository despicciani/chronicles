import assert from 'node:assert/strict';
import {test} from 'node:test';
import {groundSurface, surfaceText, surfaceSummary} from '../src/shared/groundSurface';

const ground = {elementalSurfaces:{'1,0':'water','2,0':'ice','3,0':'acid','4,0':'fire'}} as const;
const steps = [1,2,3,4].map(x=>({x,y:0}));

test('ground contacts use the first equally dangerous surface, not the last cell',()=>{
  assert.equal(groundSurface(ground,{size:1},steps),'acid');
  assert.equal(groundSurface(ground,{size:1},steps.slice().reverse()),'fire');
  assert.equal(groundSurface(ground,{size:1},steps.slice(0,2)),'ice');
  assert.equal(groundSurface(ground,{size:1},[]),undefined);
});

test('the entire footprint counts once, with flight and visibility checked before priority',()=>{
  const large={size:2};
  const map={elementalSurfaces:{'2,2':'fire','1,2':'ice'}} as const;
  const position=[{x:1,y:1}];
  assert.equal(groundSurface(map,large,position),'fire');
  assert.equal(groundSurface(map,large,position,key=>key==='1,2'),'ice');
  assert.equal(groundSurface(map,large,position,()=>false),undefined);
  assert.equal(groundSurface(map,{...large,elevationMeters:1},position),undefined);
});

test('surface hints use map rules and distinguish teleport from contact',()=>{
  assert.match(surfaceText('acid',{acidDamageFormula:'2d8'}),/2d8.*Corroído/);
  assert.match(surfaceText('ice',{iceSaveDc:17}),/17/);
  assert.equal(surfaceText('ice',{},true),'Gelo');
  assert.match(surfaceText('fire',{},true),/início do turno/);
  assert.equal(surfaceSummary(undefined,'Fogo',5,0,'regular'),'regular');
  assert.equal(surfaceSummary('turn','Corte',5,0,'regular'),'regular');
  assert.equal(surfaceSummary('entry','Fogo',0,4,''),'entrou em Fogo · 0 PV perdidos · 4 PV temporários absorvidos');
});
