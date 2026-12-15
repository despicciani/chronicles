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
  const state={combatLog:[hit,{...hit,id:'secret',eventTargetId:'b',duelRoll:{title:'Segredo',raw:25}}],maps:[{tokens:[{id:'a',type:'character'},{id:'b',type:'monster',referenceId:'hidden'}]}],
    compendium:{monsters:[{id:'hidden',hideHpFromPlayers:true}]}} as unknown as CampaignState;
  const [shown,hidden]:CombatLogEntry[]=playerHistory(state)!;
  assert.deepEqual(shown.publicLoss,{hp:5,ward:2});
  assert.equal(shown.vitality,undefined);
  assert.equal(hidden.vitality,undefined);
  assert.equal(hidden.detail,undefined);
  assert.equal(hidden.duelRoll,undefined);
  assert.equal(hidden.publicLoss,undefined);
  assert.equal(hidden.actualDamage,undefined);
  assert.equal(hidden.summary,'sofreu dano');
  assert.equal(state.combatLog![1].vitality?.hpBefore,10);
});

import {duelImpact} from '../src/shared/duelImpact';
const strike={id:'impact',defenderTokenId:'target',preDodgeTotal:17,damageTotal:8,damageType:'Fogo'};
const receipt:CombatLogEntry={id:'fire',eventId:'impact',eventTargetId:'target',category:'damage',
  timestamp:'',actorKind:'hero',actorName:'A',summary:'',actualDamage:4,
  vitality:{amount:8,revision:0,affinity:'resistant',hpBefore:5,maxHpBefore:10,tempBefore:3,hpApplied:-1,tempApplied:-3}};

test('Resultado usa apenas o alvo e o acontecimento certos, mesmo após outro dano e uma correção',()=>{
  const rows=[{...receipt,eventTargetId:'other',actualDamage:8},{...receipt,eventId:'outro'},receipt];
  const result=duelImpact(strike,rows,false);
  assert.deepEqual(result.steps.map(s=>s.value),[17,8,4,-3]);
  assert.equal(result.hp,-1);
  const edited={...receipt,actualDamage:3,vitality:{...receipt.vitality!,amount:6,revision:1,hpApplied:0}};
  const fixed=duelImpact(strike,[{...receipt,correctionOf:'fire'},edited],false);
  assert.deepEqual(fixed.steps.map(s=>s.value),[17,8,6,3,-3]);
  assert.equal(fixed.hp,0);
});

test('A tela pública recebe a conta sem a ficha e remove o detalhamento quando o mestre oculta os PV',()=>{
  const t={id:'target',type:'character',hideHpFromPlayers:false};
  const c={maps:[{tokens:[t]}],combatLog:[receipt]} as unknown as CampaignState;
  const shown:CombatLogEntry[]=playerHistory(c)!;
  assert.deepEqual(shown[0].publicImpact,{amount:8,hpApplied:-1,tempApplied:-3,affinity:'resistant'});
  assert.deepEqual(duelImpact(strike,shown,false),duelImpact(strike,[receipt],false));
  t.hideHpFromPlayers=true;
  const masked:CombatLogEntry[]=playerHistory(c)!;
  assert.equal(masked[0].publicImpact,undefined);
  assert.equal(duelImpact(strike,shown,true).hp,undefined);
  assert.deepEqual(duelImpact(strike,shown,true).steps,[]);
});

test('Excesso, imunidade e absorção total têm resultados distintos',()=>{
  const update=(hpApplied:number,tempApplied:number,actualDamage:number)=>duelImpact(strike,[
    {...receipt,actualDamage,vitality:{...receipt.vitality!,hpApplied,tempApplied,affinity:actualDamage?'normal':'immune'}}],false);
  assert.equal(update(-2,-3,8).steps.at(-1)?.value,3);
  assert.equal(update(0,0,0).immune,true);
  assert.equal(update(0,-8,8).ward,8);
  assert.equal(update(0,-8,8).immune,false);
});

import {resolveDamageWithAffinities} from '../src/shared/rulesEngine';
import {correctVitality} from '../src/shared/vitalityCorrection';
import {campaignFixture,tokenFixture} from './fixtures';

test('Parcelas preservam os tipos escolhidos, pesos e defesas do golpe ao corrigir na Crônica',()=>{
  const state=campaignFixture();
  const map=state.maps.find(m=>m.id===state.activeMapId)!;
  map.tokens=[tokenFixture('target',{hp:12,maxHp:20,hideHpFromPlayers:false})];
  const {affinity,finalAmount}=resolveDamageWithAffinities(8,'2 Gelo + Fogo ou Raio + Veneno',{
    resistances:['Gelo'],vulnerabilities:['Raio'],immunities:['Veneno']});
  assert.equal(finalAmount,6);
  state.combatLog=[{...receipt,actualDamage:6,vitality:{...receipt.vitality!,mapId:map.id,tokenId:'target',
    hpBefore:18,maxHpBefore:20,hpApplied:-6,tempBefore:0,tempApplied:0,affinity}}];
  const revised=correctVitality(state,'fire',0,11);
  const rows=playerHistory(revised)!;
  const impact=duelImpact(strike,rows,false);
  assert.deepEqual(impact.shares?.map(p=>[p.type,p.before,p.after]),[['Gelo',6,3],['Raio',2,4],['Veneno',3,0]]);
  assert.equal(impact.hp,-7);
  assert.equal(revised.maps.find(m=>m.id===map.id)!.tokens[0].hp,11);
  assert.equal(duelImpact(strike,rows,true).shares,undefined);
  map.tokens[0].hideHpFromPlayers=true;
  const hidden=playerHistory(state)![0];
  assert.ok(hidden);
  assert.equal('publicImpact' in hidden ? hidden.publicImpact : undefined,undefined);
});

test('Danos antigos sem nomes de elemento e afinidades iguais ainda fecham a conta',()=>{
  const result=duelImpact(strike,[{...receipt,actualDamage:3,vitality:{...receipt.vitality!,affinity:{portions:[
    {weight:3,affinity:'resistant'},{weight:5,affinity:'resistant'}]}}}],false);
  assert.deepEqual(result.shares?.map(p=>[p.type,p.after]),[['Parte 1',1],['Parte 2',2]]);
  assert.equal(duelImpact(strike,[receipt],false).shares,undefined);
});

test('Correção não afeta um substituto que reutiliza o identificador do alvo',()=>{
  const state=campaignFixture();
  const map=state.maps.find(m=>m.id===state.activeMapId)!;
  map.tokens=[tokenFixture('target',{type:'monster',referenceId:'other',hp:10,maxHp:12,hideHpFromPlayers:false})];
  state.combatLog=[{...receipt,vitality:{...receipt.vitality!,mapId:map.id,tokenId:'target',
    originalTarget:{type:'monster',referenceId:'old'}}}];
  assert.throws(()=>correctVitality(state,'fire',0,7),/alvo original/);
  assert.equal(playerHistory(state)![0].actualDamage,undefined);
  assert.equal(map.tokens[0].hp,10);
});
