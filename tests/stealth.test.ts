import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {hidingPlace,hidePreview,resolveHide,preserveStealth,revealStealth} from '../src/shared/stealth';

function setup(){
  const c=campaignFixture(),h=c.characters[0],m=c.maps.find(x=>x.id===c.activeMapId)!;
  h.hp=10;h.activeConditionIds=[];h.classId='classe-ladino';h.level=2;
  const t=tokenFixture('hero',{type:'character',referenceId:h.id});
  const guard=tokenFixture('sentinela',{x:6,y:2});
  m.tokens=[t,guard];m.terrainCells={};m.gmMarkers=[];m.fogEnabled=false;m.darknessEnabled=true;
  c.combat={active:true,round:1,currentTurnIndex:0,combatants:[{...t,type:'character',id:'cb',tokenId:t.id,initiative:1,
    speedMeters:6,remainingMoveMeters:6,actionAvailable:true,actionsRemaining:1,bonusActionAvailable:true,reactionAvailable:true,effects:[]}]};
  const q={mapId:m.id,tokenId:t.id,stamp:hidePreview(c,m,t).stamp,mode:'normal' as const};
  return {c,t,h,m,q,guard};
}
test('Furtividade distingue visão pessoal de luz compartilhada e revalida antes do gasto',()=>{
  const {c,t,h,m,q}=setup();
  t.lightSource='darkvision';
  assert.ok(hidingPlace(c,m,t).shadow);
  t.lightSource='torch';
  assert.ok(!hidingPlace(c,m,t).shadow);
  assert.throws(()=>resolveHide(c,q,h.id,'p','1'),/à vista/);
  assert.equal(c.combat.combatants[0].bonusActionAvailable,true);
  m.terrainCells={'2,3':'cover'};
  assert.equal(hidingPlace(c,m,t).reason,'');
});
test('Empate favorece o observador, sem revelar identidade no bloqueio',()=>{
  const {c,t,m,guard}=setup();
  t.stealthTotal=hidingPlace(c,m,t).observers[0].pp;
  assert.ok(hidingPlace(c,m,t).observers[0].detected);
  guard.x=3;
  assert.match(hidingPlace(c,m,t).reason,/adjacente/);
  assert.doesNotMatch(hidingPlace(c,m,t).reason,/sentinela/);
  guard.hp=0;
  assert.equal(hidingPlace(c,m,t).observers.length,0);
});
test('Uma ação bônus por teste mesmo com ficha antiga e dois cliques',()=>{
  const {c,h,q}=setup();
  assert.throws(()=>resolveHide(c,q,'other','p','1'));
  const {state}=resolveHide(c,q,h.id,'p','1');
  assert.throws(()=>resolveHide(state,q,undefined,'gm','2'),/já resolvido/);
  const result=preserveStealth(state,c);
  assert.equal(result.combat.combatants[0].bonusActionAvailable,false);
  assert.equal(result.combat.combatants[0].actionAvailable,true);
  assert.equal(result.maps.find(m=>m.id===q.mapId)?.tokens[0].stealthRevision,1);
});

test('Revelar impede que uma edição atrasada restaure a emboscada',()=>{
  const {c,h,q}=setup();
  const {state}=resolveHide(c,q,h.id,'p','1');
  const update={...state,maps:state.maps.map(m=>({...m,tokens:m.tokens.map(revealStealth)}))};
  const shown=preserveStealth(state,update);
  assert.equal(shown,update);
  const stale=preserveStealth(shown,state);
  const hero=stale.maps.find(m=>m.id===q.mapId)!.tokens[0];
  assert.equal(hero.stealthTotal,null);
  assert.equal(hero.stealthRevision,2);
  assert.equal(revealStealth(hero),hero);
  assert.equal(stale.combat.combatants[0].bonusActionAvailable,false);
});
test('Em mapas antigos, o primeiro ataque também protege a revelação',()=>{
  const {c,t,m}=setup();
  t.stealthTotal=18;
  const revealed=revealStealth(t);
  const state={...c,maps:[{...m,tokens:[revealed]}]};
  assert.equal(revealed.stealthRevision,1);
  assert.equal(preserveStealth(state,c).maps.find(x=>x.id===m.id)!.tokens[0].stealthTotal,null);
});
