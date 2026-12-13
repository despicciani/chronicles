import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {canSeeMarker,spotMarkers,groupPerception} from '../src/shared/spotMarkers';
import type {GmMapMarker,RollLogEntry} from '../src/shared/types';

function scene(){
  const c=campaignFixture(),[map,other]=c.maps,[a,b]=c.characters;
  c.settings.mapViewMode='token-map';
  a.tokenMapId=map.id;b.tokenMapId=other.id;
  map.tokens=[a,b].map(h=>tokenFixture(h.id,{referenceId:h.id,type:'character'}));
  other.tokens=[tokenFixture('copy',{referenceId:b.id,type:'character'})];
  map.fogEnabled=true;map.revealedCells=['1,1'];map.darknessEnabled=false;
  const secret:GmMapMarker={id:'h',x:1,y:1,kind:'secret',title:'Vitral',revealed:false,perceptionDc:15};
  map.gmMarkers=[secret,{...secret,id:'mist',title:'Névoa',y:3}];
  const roll:RollLogEntry={id:'r',title:'Percepção',timestamp:'',total:15,rollerName:a.name,rollerRole:'player',
    individualRolls:[],formula:'1d20',isSecret:false,details:''};
  return {c,a,b,map,secret,roll};
}
test('Percepção em grupo usa a posição atual e exclui outros mapas e marcas já percebidas',()=>{
  const {c,a,map,secret}=scene();
  const roll=()=>groupPerception(c,map,secret,()=>.99);
  assert.deepEqual(roll().map(r=>r.id),[a.id]);
  assert.equal(roll()[0].passed,true);
  assert.equal(groupPerception(c,map,secret,()=>0)[0].passed,false);
  secret.visibleToCharacterIds=[a.id];
  assert.deepEqual(roll(),[]);
  secret.visibleToCharacterIds=[];map.revealedCells=[];
  assert.deepEqual(roll(),[]);
});
test('Percepção não entrega nomes na névoa nem concede uma segunda descoberta no mesmo lugar',()=>{
  const {c,a,b,map,roll}=scene();
  for(const skip of [{isFumble:true},{total:14},{fromTray:true},{rollerName:b.name}]){
    assert.equal(spotMarkers(c,a,{...roll,...skip}).state,c);
  }
  const found=spotMarkers(c,a,roll);
  assert.deepEqual(found.names,['Vitral']);
  assert.equal(spotMarkers(found.state,a,roll).state,found.state);
  const m=found.state.maps.find(v=>v.id===map.id)!.gmMarkers![0];
  assert.equal(canSeeMarker(m,b.id,null,null),false);
  assert.equal(canSeeMarker(m,a.id,null,new Set()),false);
  assert.equal(canSeeMarker(m,a.id,new Set(['1,1']),new Set(['1,1'])),true);
});
