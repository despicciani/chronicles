import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture} from './fixtures';
import type {SkillCheckRequest} from '../src/shared/types';
import {checkRoster,excuseCheck,requestedFormula,resolveRequestedCheck} from '../src/shared/requestedCheck';

function fixture(){
  const c=campaignFixture();
  const [h,b]=c.characters;
  c.characters=[h,b];
  h.ownerPlayerId='a';b.ownerPlayerId='b';
  const q:SkillCheckRequest={id:'question',dc:11,skillOrAttrId:c.compendium.attributes[0].id,
    label:'Força',createdAt:'12:00',results:[],isGroupCheck:true};
  const actor={playerId:'a',characterId:h.id,role:'player' as const};
  const attempt={checkId:q.id,characterId:h.id,mode:'advantage' as const};
  return {c,q,h,b,actor,attempt};
}

test('Um único resultado alimenta o pedido e a Crônica, inclusive quando há vantagem',()=>{
  const {c,q,h,b,actor,attempt}=fixture();
  q.hideDc=true;
  const resolved=resolveRequestedCheck(c,q,attempt,actor);
  const result=resolved.check.results[0];
  assert.equal(resolved.entry.total,result.total);
  assert.equal(resolved.entry.d20Natural,result.d20);
  assert.equal(resolved.entry.rolledDice?.filter(d=>d.sides===20).length,2);
  assert.equal(resolved.entry.difficulty,undefined);
  assert.equal(resolved.entry.checkPassed,undefined);
  assert.throws(()=>resolveRequestedCheck(resolved.campaign,resolved.check,attempt,actor));
  assert.throws(()=>resolveRequestedCheck(c,q,attempt,{...actor,characterId:b.id}));
  assert.throws(()=>resolveRequestedCheck(c,q,{...attempt,formula:'1d20 + 777'},actor),/bônus/);
  assert.ok(requestedFormula(c,h,q.skillOrAttrId).formula.startsWith('1d20'));
});

test('A dispensa preserva resultados e não autoriza o mestre a rolar atribuições individuais',()=>{
  const {c,q,h,b,actor,attempt}=fixture();
  q.targetCharacterIds=checkRoster(c,q);
  q.assignments={[h.id]:q.skillOrAttrId,[b.id]:q.skillOrAttrId};
  assert.throws(()=>resolveRequestedCheck(c,q,attempt,{...actor,role:'gm'}));
  const {check}=resolveRequestedCheck(c,q,attempt,actor);
  assert.equal(excuseCheck(check,h.id),check);
  const revised=excuseCheck(check,b.id);
  assert.deepEqual(checkRoster(c,revised),[h.id]);
  assert.deepEqual(revised.results,check.results);
  assert.throws(()=>resolveRequestedCheck(c,revised,{...attempt,characterId:b.id},{...actor,characterId:b.id,playerId:'b'}));
  assert.throws(()=>resolveRequestedCheck(c,q,{...attempt,checkId:'old'},actor));
});
