import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import {computeCharacterStats} from '../src/shared/rulesEngine';
import {campPreview,resolveCamp,type RestKind} from '../src/shared/campRest';
import type {CampaignState} from '../src/shared/types';

const plan=(c:CampaignState,ids:string[],mode:RestKind)=>({kind:'camp-rest' as const,mode,ids,stamp:campPreview(c,ids,mode).stamp});
test('camp preview rolls no dice, shows short recovery and protects manual counters',t=>{
  const c=campaignFixture(),h=c.characters[0];
  h.hp=1;h.mp=0;h.tempHp=4;h.actionSurgeUsed=true;
  h.resourceTrackers=[{id:'key',name:'Chave',current:0,max:2,resetOn:'manual'},{id:'wind',name:'Vento',current:1,max:3,resetOn:'short'}];
  c.compendium.customResources=[{id:'sun',name:'Sol',baseMax:0,perLevel:0,color:'#fff',shortName:'S',resetOn:'short'}];
  h.customResourceValues={sun:{current:0}};
  const def=c.compendium.items[0];
  def.rechargeType='short-rest';def.maxCharges=4;
  h.inventory=[{id:'a',itemId:def.id,chargesRemaining:1,equipped:false,quantity:1}];
  const before=JSON.stringify(c);
  const rng=t.mock.method(Math,'random',()=>0);
  const {rows:[row]}=campPreview(c,[h.id],'short');
  assert.equal(rng.mock.callCount(),0);
  assert.equal(JSON.stringify(c),before);
  assert.ok(row.restored.includes('Vento 1 → 3'));
  assert.ok(row.restored.includes('Sol 0 → 1'));
  assert.ok(row.restored.includes(def.name+' · cargas 1 → 4'));
  const command=plan(c,[h.id],'short');
  const result=resolveCamp(c,command,'one');
  const after=result.state.characters[0];
  assert.equal(after.hp,row.low);
  assert.equal(after.mp,row.nextMp);
  assert.equal(after.tempHp,4);
  assert.equal(after.resourceTrackers?.[0].current,0);
  assert.equal(after.actionSurgeUsed,false);
  assert.throws(()=>resolveCamp(result.state,command,'two'));
});
test('long rest removes all selected effects before calculating the targets maximum, regardless of order',()=>{
  for(const reverse of [true,false]){
    const c=campaignFixture(),[target,caster]=c.characters;
    target.hp=1;caster.hp=1;
    const max=computeCharacterStats(target,c).maxHp;
    c.compendium.conditions.push({...c.compendium.conditions[0],id:'curse',name:'Eclipse',modifiers:[{target:'maxHp',value:-2}]});
    target.activeConditionIds=['curse'];
    caster.concentratingSpell='Eclipse';
    caster.activeTrackedEffects=[{abilityName:'Eclipse',abilityKey:'a',conditionId:'curse',targetNames:['Oculto'],targetCharacterIds:[target.id],targetTokenIds:[]}];
    if(reverse)c.characters.reverse();
    const ids=[caster.id,target.id];
    const preview=campPreview(c,ids,'long',false);
    assert.ok(!JSON.stringify(preview.rows).includes('Oculto'));
    assert.equal(preview.rows.find(r=>r.id===target.id)?.high,max);
    const {state}=resolveCamp(c,plan(c,ids,'long'),'two');
    assert.equal(state.characters.find(h=>h.id===target.id)?.hp,max);
    assert.equal(state.characters.find(h=>h.id===caster.id)?.concentratingSpell,null);
  }
});
test('rest refuses stale, duplicated and downed selections without granting partial healing',()=>{
  const c=campaignFixture(),[a,b]=c.characters;
  a.hp=3;b.hp=4;
  const cmd=plan(c,[a.id,b.id],'long');
  b.hp=2;
  assert.throws(()=>resolveCamp(c,cmd,'stale'));
  b.hp=0;
  assert.throws(()=>resolveCamp(c,plan(c,[a.id,b.id],'long'),'downed'));
  assert.throws(()=>resolveCamp(c,plan(c,[a.id,a.id],'short'),'duplicate'));
  assert.equal(a.hp,3);
});
