import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignFixture,tokenFixture} from './fixtures';
import {changeStage,stageView,type StageChange} from '../src/shared/spotlight';

function setup(){
  const c=campaignFixture();
  const [a,b]=c.characters;
  a.ownerPlayerId='a';b.ownerPlayerId='b';
  const map=c.maps.find(m=>m.id===c.activeMapId)!;
  map.tokens=[tokenFixture('hidden',{isHidden:true,hideNameFromPlayers:true,visibleToCharacterIds:[a.id]}),
    tokenFixture('b',{type:'character',referenceId:b.id})];
  const enter=(id:string,characterId?:string,tokenId?:string):StageChange=>({kind:'enter',entry:{
    id,slot:'left',speakerName:'Outro nome',color:'#aaa',dialogue:'Olá',tone:'normal',updatedAt:1,characterId,tokenId
  }});
  const blank={left:null,right:null};
  return {c,a,b,map,blank,enter};
}
test('Duas entradas à esquerda preservam ambas as falas e uma saída atrasada não apaga uma resposta',()=>{
  const {c,a,b,blank,enter}=setup();
  const first=changeStage(c,blank,enter('1',a.id),false,'a');
  const both=changeStage(c,first,enter('2',b.id),false,'b');
  assert.equal(both.left?.speakerName,a.name);
  assert.equal(both.right?.speakerName,b.name);
  const response=changeStage(c,both,{...enter('3',a.id),expected:'1'},false,'a');
  assert.equal(response.left?.id,'3');
  assert.equal(changeStage(c,response,{kind:'leave',side:'left',expected:'1'},true,'gm'),response);
  assert.equal(changeStage(c,response,{kind:'leave',side:'left',expected:'3'},false,'b'),response);
  assert.equal(changeStage(c,response,{kind:'leave',side:'all'},false,'a'),response);
});
test('O jogador só pode colocar seu herói e não pode vincular outro token',()=>{
  const {c,a,b,blank,enter}=setup();
  for(const op of [enter('1',b.id),enter('1',a.id,'b'),enter('2',undefined,'hidden')])
    assert.equal(changeStage(c,blank,op,false,'a'),blank);
});
test('Retratos ocultos respeitam a lista de visibilidade e desaparecem junto com o token',()=>{
  const {c,map,blank,enter}=setup();
  const state=changeStage(c,blank,enter('1',undefined,'hidden'),true,'gm');
  assert.equal(stageView(c,state,false,'b').left,null);
  assert.equal(stageView(c,state,false,'a').left?.speakerName,'???');
  assert.equal(stageView(c,state,true,'gm').left?.speakerName,'hidden');
  map.tokens=[];
  assert.equal(stageView(c,state,true,'gm').left,null);
});
