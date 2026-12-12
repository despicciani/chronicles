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

import {eventOutcomes,playerHistory,outcomeText} from '../src/shared/combatOutcome';
import type {CombatLogEntry,CampaignState} from '../src/shared/types';

test('A Crônica usa a perda efetiva e não soma uma correção duas vezes',()=>{
  const header:CombatLogEntry={id:'area',eventId:'a',actorName:'Mesa',actorKind:'system',
    category:'spell',timestamp:'',summary:'Frio',saveResults:[
      {tokenId:'t',name:'Heroína',status:'failed',applied:true,damageToApply:19},
      {tokenId:'u',name:'Aliado',status:'passed',applied:true,damageToApply:0},
      {tokenId:'v',name:'Pendente',status:'failed',applied:false,damageToApply:19}
    ]};
  const hit:CombatLogEntry={...header,category:'damage',saveResults:undefined,id:'receipt',eventTargetId:'t',actualDamage:15,
    vitality:{revision:1,hpApplied:-3,tempApplied:-4,amount:15,hpBefore:3,tempBefore:4,maxHpBefore:23,affinity:'normal'}};
  const rows:CombatLogEntry[]=[header,hit,{...hit,id:'correction',correctionOf:'receipt'},
    {...hit,eventId:'b',id:'other'},{...header,id:'focus',category:'condition',eventTargetId:'t',concentrationState:'lost',saveResults:undefined}];
  const results=eventOutcomes(rows,['a']);
  assert.deepEqual(results.get('t'),{save:'failed',focus:'lost',hp:3,ward:4,calculated:15});
  assert.equal(results.get('u')?.hp,0);
  assert.equal(results.has('v'),false);
  assert.equal(outcomeText(results.get('t')!,true),'Falhou na salvaguarda · Perdeu a concentração');
});

test('O histórico público preserva os números autorizados e exclui as fichas de correção',()=>{
  const hit:CombatLogEntry={id:'hp',actorKind:'hero',actorName:'A',timestamp:'',category:'damage',eventId:'event',eventTargetId:'a',
    actualDamage:7,summary:'−7',detail:'2 PV temporários',vitality:{amount:7,hpBefore:10,tempBefore:2,maxHpBefore:10,revision:0,hpApplied:-5,tempApplied:-2,affinity:'normal'}};
  const state={combatLog:[hit,{...hit,id:'secret',eventTargetId:'b'}],maps:[{tokens:[{id:'a',type:'character'},{id:'b',type:'monster',referenceId:'hidden'}]}],
    compendium:{monsters:[{id:'hidden',hideHpFromPlayers:true}]}} as unknown as CampaignState;
  const [shown,hidden]:CombatLogEntry[]=playerHistory(state)!;
  assert.deepEqual(shown.publicLoss,{hp:5,ward:2});
  assert.equal(shown.vitality,undefined);
  assert.equal(hidden.vitality,undefined);
  assert.equal(hidden.detail,undefined);
  assert.equal(hidden.publicLoss,undefined);
  assert.equal(hidden.actualDamage,undefined);
  assert.equal(hidden.summary,'sofreu dano');
  assert.equal(state.combatLog![1].vitality?.hpBefore,10);
});
