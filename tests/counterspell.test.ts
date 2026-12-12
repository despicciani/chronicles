import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {counterspellBlock} from '../src/shared/counterspell';
import type {CounterspellPrompt} from '../src/shared/types';

function setup(){
  const campaign=campaignFixture();
  const map=campaign.maps.find(m=>m.id===campaign.activeMapId)!;
  const h=campaign.characters[0];
  h.mp=3;h.hp=8;h.activeConditionIds=[];
  h.customAbilities=[];
  h.knownAbilityIds=['test-counterspell'];
  campaign.compendium.abilities.push({...campaign.compendium.abilities[0],id:'test-counterspell',name:'Contramágica',
    counterspellReaction:true,actionType:'Reação',costMp:3,maxUsesPerRest:1});
  const reactor=tokenFixture('cs-reactor',{type:'character',referenceId:h.id,x:1,y:1});
  const caster=tokenFixture('cs-caster',{x:2,y:1});
  map.tokens=[reactor,caster];map.terrainCells={};map.wallMeta={};
  const entry={name:h.name,characterId:h.id,tokenId:reactor.id,spellcastingMod:2,mpCost:3,color:'#fff',abilityId:'test-counterspell'};
  const prompt:CounterspellPrompt={id:'spell',casterTokenId:caster.id,casterName:'Mago',casterColor:'#fff',spellName:'Chamas',spellLevel:4,reactors:[entry]};
  return {check:()=>counterspellBlock(campaign,prompt,entry),h,reactor,caster,map};
}
test('Contramágica confere a ficha no momento da decisão',()=>{
  const {h,check}=setup();
  assert.equal(check(),undefined);
  h.mp=2;assert.match(check()!,/insuficiente/);
  h.mp=3;h.abilityUsesRemaining={'test-counterspell':0};assert.equal(check(),'Sem usos restantes');
  h.abilityUsesRemaining={'test-counterspell':1};assert.equal(check(),undefined);
  h.knownAbilityIds=[];assert.equal(check(),'Técnica indisponível');
});
test('Contramágica perde validade se o alvo sair do mapa, ficar distante ou o herói for atordoado',()=>{
  const {check,reactor,caster,map}=setup();
  reactor.activeConditionIds=['cond-atordoado'];assert.equal(check(),'Sem condições de reagir');
  reactor.activeConditionIds=[];caster.elevationMeters=24;assert.match(check()!,/alcance/);
  caster.elevationMeters=0;assert.equal(check(),undefined);
  map.tokens=[reactor];assert.equal(check(),'Fora do mapa da magia');
});
