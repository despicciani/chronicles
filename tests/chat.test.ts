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
