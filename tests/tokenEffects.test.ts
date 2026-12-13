import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tokenEffects} from '../src/shared/tokenEffects';
import type {CampaignState,MapToken,Combatant,Character} from '../src/shared/types';

const state={compendium:{skills:[{id:'ref',name:'Reflexos'}],conditions:[
  {id:'fire',name:'Queimando',tickEffect:{mode:'damage',trigger:'end',formula:'1d6'},endOfTurnSave:{skillId:'ref',dc:15}},
  {id:'old',name:'Antigo'},
]}} as unknown as CampaignState;
const token={activeConditionIds:['fire','fire']} as MapToken;
const cb={effects:[
  {id:'2',label:'Queimando',remainingRounds:3},
  {id:'1',label:'Fogo',conditionId:'fire',remainingRounds:1},
  {id:'0',label:'Antigo',conditionId:'old',remainingRounds:2},
]} as Combatant;

test('a creature groups old and current clocks without reviving expired effects',()=>{
  const rows=tokenEffects(state,token,null,cb,true);
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].rounds,[1,3]);
  assert.equal(rows[0].end,'Dano 1d6');
  assert.equal(rows[0].save,'Reflexos · CD 15');
  assert.equal(tokenEffects(state,token,{activeConditionIds:[]} as unknown as Character,cb,true).length,0);
});
test('the preview conceals private condition mechanics for bystanders',()=>{
  const [row]=tokenEffects(state,token,undefined,cb,false);
  assert.equal(row.save,'Salvaguarda');
  assert.equal(row.end,undefined);
  const visible=structuredClone(state);
  visible.compendium.conditions[0].publicToPlayers=true;
  assert.equal(tokenEffects(visible,token,null,cb,false)[0].save,'Reflexos · CD 15');
});
