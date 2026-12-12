import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Interlude,type Memory,type SceneCommand} from '../src/shared/interlude';

const memory:Memory={id:'a',title:'Último sino',timestamp:'2026-12-12',art:'abadia',text:'Antiga',options:['Sim','Não'],choice:1,totals:[3,1]};
const archive=[memory,{...memory,id:'b',title:'O porto'}];
const pages=[{id:'a',text:'A escolha'},{id:'b',text:'O que sucedeu'}];
const recap={kind:'recap' as const,pages};
test('invalid recaps cannot reserve the table or interrupt a presentation',()=>{
  const room=new Interlude();
  for(const bad of [{pages:[]},{pages:[pages[0],pages[0]]},{pages:[{id:'missing',text:''}]},
      {pages:[{id:'a',text:'x'.repeat(601)}]},{music:'file:///private.wav'},{pages:[null]}]){
    assert.equal(room.apply({...recap,...bad} as SceneCommand,true,'gm',archive),false);
    assert.equal(room.view('a'),null);
  }
  assert.ok(room.apply({kind:'open',draft:memory},true,'gm'));
  assert.equal(room.apply(recap,true,'gm',archive),false);
  room.reset();
  assert.ok(room.apply(recap,true,'gm',archive));
  const first=room.view('player')!;
  assert.equal(first.text,'A escolha');
  assert.equal(first.options.length,0);
  assert.ok(!('choice' in first)&&!('totals' in first));
  assert.equal(room.apply({kind:'turn',from:0,direction:-1,id:first.id},true,'gm'),false);
  assert.equal(room.apply({kind:'turn',from:0,direction:1,id:first.id},true,'gm'),true);
  assert.equal(room.apply({kind:'turn',from:0,direction:1,id:first.id},true,'gm'),false);
  assert.equal(room.view('another')?.text,'O que sucedeu');
  room.reset();
  assert.equal(room.view('another'),null);
  assert.equal(memory.text,'Antiga');
});
