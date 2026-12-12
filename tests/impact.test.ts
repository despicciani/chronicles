import assert from 'node:assert/strict';
import {test} from 'node:test';
import {impactOf,impactLabel,hideImpactNumbers} from '../src/shared/impact';

test('map feedback distinguishes shielding, immunity, rounding and capped healing',()=>{
  const hit=impactOf('a',8,5,false,9,'normal');
  assert.equal(impactLabel(hit),'−3 PV');
  assert.equal(hit.absorbed,9);
  assert.equal(impactLabel(impactOf('a',8,8,false,4,'normal')),'Absorvido');
  assert.equal(impactLabel(impactOf('a',8,8,false,0,'immune')),'Imune');
  assert.equal(impactLabel(impactOf('a',8,8,false,0,'resistant')),'Resistiu');
  assert.equal(impactLabel(impactOf('a',8,8,true,0,'normal')),'PV cheios');
  assert.equal(impactLabel(impactOf('a',6,8,true,0,'normal')),'+2 PV');
  assert.equal(impactOf('a',0,4,true,0,'normal').state,'recovered');
  assert.equal(impactLabel(impactOf('a',0,0,false,0,'normal')),'Sem perda de PV');
  assert.equal(impactLabel({tokenId:'a',isHeal:true,amount:0,state:'dead'}),'Requer ressurreição');
});
test('a hidden HP impact has no numeric change, affinity or absorption detail',()=>{
  const masked=hideImpactNumbers({...impactOf('a',7,0,false,10,'resistant','Frio · resistente'),afterDuel:true});
  assert.deepEqual(masked,{tokenId:'a',amount:0,isHeal:false,state:'hidden',afterDuel:true});
  assert.equal(impactLabel(masked),'Impacto');
});
