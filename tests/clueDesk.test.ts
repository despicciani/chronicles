import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ClueDesk} from '../server/clueDesk';
import {campaignFixture} from './fixtures';
import type {ConnectedPlayerInfo,HandoutPayload} from '../src/shared/types';

function prepare(){
  const c=campaignFixture(),desk=new ClueDesk();
  const [a,b]=c.characters;
  a.ownerPlayerId='one';b.ownerPlayerId='two';
  const member=(id:string,hero?:string):ConnectedPlayerInfo=>({
    playerId:id,socketId:id,playerName:'Mesmo nome',playerColor:'#fff',role:hero?'player':'gm',characterId:hero
  });
  const gm=member('gm'),one=member('one',a.id),two=member('two',b.id);
  const letter:HandoutPayload={title:'O selo',text:'Ponte',sentAt:'18:00',id:'A',recipientCharacterIds:[a.id,b.id]};
  return {desk,c,gm,one,two,letter,a,b};
}

test('Uma pista por participante, em ordem e sem revelar os outros destinatários',()=>{
  const {desk,c,gm,one,two,letter,a,b}=prepare();
  desk.send(c,letter,[gm,one]);
  desk.send(c,letter,[gm,one]);
  desk.send(c,{...letter,id:'B'},[gm,one,two]);
  assert.deepEqual(desk.inbox(one).map(h=>h.id),['A','B']);
  assert.deepEqual(desk.inbox(one)[0].recipientCharacterIds,[a.id]);
  assert.deepEqual(desk.inbox(two)[0].recipientCharacterIds,[b.id]);
  assert.equal(desk.mark(one,'B','closed'),false);
  assert.equal(desk.mark(one,'A','opened'),true);
  assert.equal(desk.mark(one,'A','closed'),true);
  assert.equal(desk.mark(one,'A','closed'),false);
  assert.equal(desk.inbox({...one,socketId:'again'})[0].id,'B');
  assert.equal(desk.inbox(two)[0].id,'A');
  assert.deepEqual(desk.receipts([gm,one])[1].recipients.map(r=>r.status),['closed','away']);
  desk.clear();
  assert.deepEqual(desk.inbox(two),[]);
  assert.deepEqual(desk.receipts([gm]),[]);
});

test('Trocar de dono revoga a pista pendente mesmo se o herói voltar ao jogador anterior',()=>{
  const {desk,c,gm,one,two,letter,a}=prepare();
  desk.send(c,{...letter,recipientCharacterIds:[a.id]},[gm]);
  assert.equal(desk.inbox({...one,inLobby:true}).length,0);
  assert.equal(desk.inbox({...one,characterId:two.characterId}).length,0);
  a.ownerPlayerId=two.playerId;
  assert.ok(desk.reconcile(c));
  assert.equal(desk.inbox({...two,characterId:a.id}).length,0);
  a.ownerPlayerId=one.playerId;
  assert.equal(desk.inbox(one).length,0);
  assert.equal(desk.receipts([gm,one])[0].recipients[0].status,'revoked');
});

test('Destinatário inválido ou nome ambíguo nunca transforma uma pista privada em pública',()=>{
  const {desk,c,gm,one,two,letter}=prepare();
  for(const ids of [[],['missing'],undefined]){
    assert.throws(()=>desk.send(c,{...letter,recipientCharacterIds:ids,targetPlayerName:'Mesmo nome'},[gm,one,two]));
  }
  assert.equal(desk.inbox(one).length,0);
  assert.throws(()=>desk.send(c,{...letter,recipientCharacterIds:undefined},[gm]));
  desk.send(c,{...letter,recipientCharacterIds:undefined},[gm,one,{...two,inLobby:true}]);
  assert.equal(desk.inbox(one).length,1);
  assert.equal(desk.inbox(two).length,0);
});
