import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignFixture} from './fixtures';
import {planCost,previewTurn,type PlannedStep} from '../src/shared/turnPlan';
import type {Combatant} from '../src/shared/types';

const campaign=campaignFixture();
const hero={...campaign.characters[0],mp:6,hp:5,extraAttacksOverride:2,actionSurgeUsed:false};
const cb:Combatant={id:'a',type:'character',name:'A',initiative:10,hp:5,maxHp:10,defense:10,
  speedMeters:6,remainingMoveMeters:3,actionAvailable:true,bonusActionAvailable:true,
  reactionAvailable:true,isHidden:false,color:'#fff',effects:[]};
const action:PlannedStep={economy:'Padrão'};
const weapon={...action,weapon:true};
const bonus:PlannedStep={economy:'Bônus'};
const surge:PlannedStep={economy:'Livre',surge:true};
const check=(steps:PlannedStep[],current=cb)=>previewTurn(steps,hero,campaign,current).warnings;

test('Plano distingue ataque extra de ação, Surto e ordem sem gastar',()=>{
  const original=JSON.stringify([cb,hero]);
  assert.deepEqual(check([weapon,weapon,action]),[undefined,undefined,'Sem ação']);
  assert.deepEqual(check([weapon,action,weapon]),[undefined,'Sem ação',undefined]);
  assert.deepEqual(check([weapon,surge,action]),[undefined,undefined,undefined]);
  assert.deepEqual(check([action,action,surge]),[undefined,'Sem ação',undefined]);
  assert.deepEqual(check([action,surge,action],{...cb,actionSurgeUsed:true}),[undefined,'Surto já usado','Sem ação']);
  assert.deepEqual(check([action,action],{...cb,actionsRemaining:2}),[undefined,undefined]);
  assert.equal(JSON.stringify([cb,hero]),original);
});
test('Plano separa bônus, reações e movimento e ignora opções bloqueadas',()=>{
  assert.deepEqual(check([{...bonus,blocked:true},bonus,bonus]),[undefined,undefined,'Sem ação bônus']);
  for(const economy of ['Reação','Movimento'] as const)
    assert.deepEqual(check([{economy},{economy}]),[undefined,'Sem '+economy.toLowerCase()]);
  assert.deepEqual(previewTurn([action,action],hero,campaign).warnings,[undefined,undefined]);
});
test('Plano preserva o último PV e contabiliza custos mesmo ao comparar alternativas',()=>{
  const p=previewTurn([{...action,amount:4},{...bonus,amount:4},{...bonus,amount:2}],hero,campaign,cb);
  assert.deepEqual(p.warnings,[undefined,'Faltam 2 PM',undefined]);
  assert.equal(p.totals.get('mp'),10);
  assert.equal(planCost(hero,campaign,'hp',5).warning,'Preserve 1 PV');
  assert.equal(planCost(hero,campaign,'hp',4).warning,undefined);
  assert.equal(planCost(hero,campaign,'removed',1).warning,'Recurso removido');
});
