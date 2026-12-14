import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {opportunityPair,opportunityView,controlsMiniature,travelInterruption} from '../src/shared/opportunityMap';
import {visitCombatMap} from '../src/shared/mapCombat';
import type {OpportunityAttackPrompt} from '../src/shared/types';

const p:OpportunityAttackPrompt={id:'op',reactorTokenId:'r',targetTokenId:'t',mapId:'b',
  reactorReferenceId:'oracle',targetReferenceId:'hero',reactorType:'monster',
  reactorColor:'#fff',reactorName:'Oráculo',targetName:'Herói',attacks:[]};

test('Reação usa o mapa de origem mesmo se outro mapa contiver uma cópia dos dois tokens',()=>{
  const c=campaignFixture();
  const [a,b]=c.maps;
  a.id='a';b.id='b';c.activeMapId='a';
  const source=tokenFixture('r',{referenceId:'oracle',controlledByCharacterId:'ally',hideNameFromPlayers:true});
  const target=tokenFixture('t',{type:'character',referenceId:'hero'});
  a.tokens=[source,target];
  b.tokens=[{...source,name:'Oráculo'},target];
  assert.equal(opportunityPair(c,p)?.source.name,'Oráculo');
  assert.equal(opportunityView(c,p,'hero')?.reactorName,'???');
  assert.equal(controlsMiniature(source,'ally'),true);
  assert.equal(controlsMiniature(source,'hero'),false);
  assert.equal(controlsMiniature(target,'hero'),true);
  b.tokens[0]={...source,referenceId:'replacement'};
  assert.equal(opportunityPair(c,p),undefined);
  b.tokens=[];
  assert.equal(opportunityPair(c,p),undefined);
  c.settings.mapViewMode='gm-peek';
  c.settings.playerVisibleMapId=a.id;
  assert.equal(visitCombatMap(c,b.id).settings.playerVisibleMapId,a.id);
  c.settings.mapViewMode='follow-gm';
  assert.equal(visitCombatMap(c,b.id).settings.playerVisibleMapId,b.id);
  assert.equal(visitCombatMap(c,'absent'),c);
});

test('Viagens aguardam reações e quedas dos viajantes, sem bloquear terceiros',()=>{
  const pending={reactions:[p],falls:[{tokenId:'f',mapId:'b'}],counterspell:false,paid:false};
  const check=(source:string,tokenId:string)=>travelInterruption([{source,tokenId}],pending);
  assert.equal(check('a','t'),undefined);
  assert.equal(check('b','other'),undefined);
  assert.match(check('b','r')!,/oportunidade/);
  assert.match(check('b','t')!,/oportunidade/);
  assert.match(check('b','f')!,/queda/);
  pending.counterspell=true;
  assert.match(check('a','t')!,/Contramágica/);
  pending.counterspell=false;
  pending.paid=true;
  assert.match(check('a','t')!,/magia/);
});
