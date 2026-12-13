import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audience,planMessage,visibleMessage,whisperThreads} from '../src/shared/chat';
import type {ChatMessageEntry,Character,ConnectedPlayerInfo} from '../src/shared/types';

const heroes=[{id:'1',name:'Aurora',ownerPlayerId:'a'},{id:'2',name:'Aurora',ownerPlayerId:'b'},
  {id:'3',name:'Azar Voss',ownerPlayerId:'c'},{id:'4',name:'Desconhecido'}] as Character[];
const players=['a','b'].map(id=>({playerId:id,role:'player',playerName:'Ana',characterName:'Aurora'})) as ConnectedPlayerInfo[];
const opts=audience(players,heroes,'d',false,'Narrador');

test('private command fails closed for incomplete, ambiguous or conflicting destinations',()=>{
  for(const input of ['/w','/sussurro  ','/whisper Ana oi','/w "Azar Voss','/w Mestre','/w Aurora segredo','/w Desconhecido carta','/falar /w Mestre']){
    const plan=planMessage(input,false,opts);
    assert.ok(plan.whisper&&plan.error,input);
  }
  assert.ok(planMessage('oi',false,opts,'player:gone').error);
  assert.ok(planMessage('/w Mestre oi',false,opts,'player:a').error);
  assert.notEqual(opts[1].label,opts[2].label);
  assert.equal(planMessage('/w Aurora oi',false,opts,'player:b').to?.playerId,'b');
  assert.equal(planMessage('/w "Azar Voss"',true,opts).to?.playerId,'c');
  assert.equal(planMessage('/w "Azar Voss" Boa noite',false,opts).text,'Boa noite');
  assert.equal(planMessage('/w Narrador oi',false,opts).to?.key,'gm');
  assert.equal(planMessage('/falar segredo',false,opts,'player:a').say,undefined);
  assert.equal(planMessage('/falar tudo bem?',false,opts).say,true);
});
test('whispers remain with the recipient after a hero changes owner and never fall back to a reused name',()=>{
  const mail={isWhisper:true,senderPlayerId:'d',recipientPlayerId:'a',recipientName:'Aurora'} as ChatMessageEntry;
  assert.equal(visibleMessage(mail,'d'),true);
  assert.equal(visibleMessage(mail,'a'),true);
  assert.equal(visibleMessage(mail,'b'),false);
  assert.equal(visibleMessage(mail,'master',true),true);
  assert.equal(visibleMessage(mail),false);
  assert.equal(visibleMessage({...mail,recipientPlayerId:undefined},'a'),false);
  const changed=audience(players,heroes.map(h=>({...h,ownerPlayerId:h.id==='3'?'z':h.ownerPlayerId})),'d',false);
  assert.ok(planMessage('a chave',false,changed,'player:c').error);
});

test('private conversations use both participant IDs, not display names or speaker tokens',()=>{
  const line=(from:string,to:string,voice:string)=>({isWhisper:true,senderPlayerId:from,
    senderRole:from==='master'?'gm':'player',senderName:voice,recipientName:to==='master'?'Mestre':'Aurora',
    recipientPlayerId:to==='master'?undefined:to}) as ChatMessageEntry;
  const rows=[line('a','d','Aurora'),line('b','d','Aurora'),line('d','a','Mago'),
    line('master','d','Oráculo'),line('master','d','Abade'),line('d','master','Mago'),line('b','a','Aurora')];
  const list=[...whisperThreads(rows,opts,'d',false).values()];
  assert.deepEqual(list.map(t=>[t.reply,t.count]),[['gm',3],['player:a',2],['player:b',1]]);
  assert.notEqual(list[1].name,list[2].name);
  const observed=[...whisperThreads(rows,opts,'master',true).values()][0];
  assert.equal(observed.reply,undefined);
  assert.equal(observed.count,1);
  assert.equal(whisperThreads(rows,opts,'newOwner',false).size,0);
});

import {emptyInbox,hydrateChat,receiveChat,readChat} from '../src/shared/chatInbox';

test('only new incoming messages count once, and reading one does not clear the others',()=>{
  const line=(id:string)=>({id} as ChatMessageEntry);
  let state=hydrateChat(emptyInbox(),[line('old')]);
  for(const id of ['a','b','a','self'])state=receiveChat(state,line(id),id==='self');
  assert.deepEqual([...state.unread],['a','b']);
  state=readChat(state,['a']);
  assert.equal(receiveChat(state,line('a'),false),state);
  assert.deepEqual([...state.unread],['b']);
  assert.deepEqual([...hydrateChat(emptyInbox(),state.messages).unread],[]);
});
test('the chat limit evicts unread rows and old messages never reappear after the latest',()=>{
  const line=(id:number)=>({id:String(id)} as ChatMessageEntry);
  let state=emptyInbox();
  for(let i=0;i<151;i++)state=receiveChat(state,line(i),false);
  assert.equal(state.unread.size,150);
  assert.equal(state.unread.has('0'),false);
  state=hydrateChat(state,Array.from({length:150},(_,i)=>line(i+2)));
  assert.equal(state.messages[0].id,'2');
  assert.equal(state.messages.at(-1)?.id,'151');
  assert.equal(state.unread.size,149);
  const live=receiveChat(state,line(152),false);
  assert.equal(hydrateChat(live,state.messages).messages.at(-1)?.id,'152');
});
