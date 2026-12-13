import {chapterScenes,memoryGroups,journeyLinks} from '../src/utils/journeyLinks';
import {assemble,recapPage,recapSuggestions} from '../src/utils/recapCuts';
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

test('scene and recap only retain the identity shown to the table',()=>{
  const room=new Interlude();
  const draft={...memory,place:' Arco ',speaker:' O Corvo ',portrait:'/uploads/bardo.png',secretNotes:'segredo',npcId:'privado'};
  assert.ok(room.apply({kind:'open',draft},true,'gm'));
  const check=()=>{
    const view=room.view('player')!;
    assert.equal(view.speaker,'O Corvo');
    assert.equal(view.place,'Arco');
    assert.equal(view.portrait,draft.portrait);
    assert.doesNotMatch(JSON.stringify(view),/segredo|privado/);
  };
  check();
  room.reset();
  assert.ok(room.apply(recap,true,'gm',[draft,archive[1]]));
  check();
});
test('reject unsafe or anonymous portraits and oversized location names',()=>{
  const room=new Interlude();
  for(const patch of [{speaker:'x',portrait:'https://invalid.test/p.jpg'},{portrait:'/uploads/x.jpg',speaker:' '},
    {place:'x'.repeat(61)},{speaker:'x'.repeat(61)}]){
    assert.equal(room.apply({kind:'open',draft:{...memory,...patch}},true,'gm'),false);
    assert.equal(room.view('a'),null);
  }
});

test('diary links use the exact follow-up and public fields, never title or prose guesses',()=>{
  const first={...memory,nextTitle:'O porto',nextId:'b',speaker:'A Guardiã',place:'Pátio'};
  const last={...archive[1],id:'c',speaker:'A   Guardia',place:'Pátio do Rei'};
  const log=[first,{...archive[1],text:'A Guardiã',place:'patio'},last];
  const links=journeyLinks(log,first);
  assert.equal(links.next,log[1]);
  assert.equal(journeyLinks(log,log[1]).previous,first);
  assert.deepEqual(links.place,[log[1]]);
  assert.deepEqual(links.speaker,[last]);
  assert.equal(journeyLinks(log,{...first,nextId:undefined}).next,undefined);
  assert.equal(journeyLinks([first,last],first).next,undefined);
  assert.deepEqual(journeyLinks(log,log[1]).speaker,[]);
});

test('automatic recaps follow the recorded path and preserve custom captions',()=>{
  const log=Array.from({length:16},(_,i)=>({...memory,id:String(i),nextId:String((i+1)%16),speaker:i%2?'A Guardiã':'O Vigia',place:i<2?'Ponte':'Praça'}));
  const sources=recapSuggestions(log,log[1],['4','1','unknown'],[log[3]]);
  const from=(name:string)=>sources.find(s=>s.kind===name)!;
  assert.equal(from('chain').total,16);
  assert.equal(from('chain').scenes.length,12);
  assert.equal(from('chain').scenes[0],log[1]);
  assert.deepEqual(from('speaker').scenes,log.filter((_,i)=>i%2));
  assert.deepEqual(from('place').scenes,log.slice(0,2));
  assert.deepEqual(from('marks').scenes,[log[1],log[4]]);
  assert.deepEqual(from('search').scenes,[log[3]]);
  assert.deepEqual(from('choices').scenes,log.slice(-12));
  assert.deepEqual(from('recent').scenes,log.slice(-3));
  const edited={id:'4',text:'Reencontro',narrated:false};
  assert.deepEqual(assemble(from('marks').scenes,[edited]),[recapPage(log[1]),edited]);
  assert.equal(recapSuggestions(archive,memory,[]).some(s=>s.kind==='chain'),false);
});
test('a group choice is narrated without attributing it to the speaker',()=>{
  const m={...memory,speaker:'O Vigia',portrait:'/uploads/eco.jpg',place:'Ponte'};
  const room=new Interlude();
  const page=recapPage(m);
  assert.equal(page.narrated,true);
  assert.ok(room.apply({kind:'recap',pages:[page]},true,'gm',[m]));
  const view=room.view('player')!;
  assert.equal(view.place,'Ponte');
  assert.equal(view.speaker,undefined);
  assert.equal(view.portrait,undefined);
  assert.match(view.text,/Não/);
  assert.equal(m.speaker,'O Vigia');
  room.reset();
  assert.equal(room.apply({kind:'recap',pages:[{...page,narrated:'yes'}]} as unknown as SceneCommand,true,'gm',[m]),false);
});

test('the journal groups public aliases by exact normalized name and preserves archive order',()=>{
  const rows=[{...memory,speaker:'Ária  da Lua',place:'Salão',options:[]},
    {...memory,id:'b',speaker:'Aria da Lua',portrait:'portrait.webp',place:'Salão real'},
    {...memory,id:'c',speaker:'Aria da Lua Nova',place:'  '}, {...memory,id:'d'}];
  const groups=memoryGroups(rows,'speaker');
  assert.equal(groups.length,2);
  assert.deepEqual(groups[0].rows,rows.slice(0,2));
  assert.equal(groups[0].cover,rows[1]);
  assert.deepEqual(chapterScenes(rows,{mode:'place',group:'salao'}),[rows[0]]);
  assert.deepEqual(chapterScenes(rows,{mode:'choices'}),rows.slice(1));
  assert.deepEqual(chapterScenes(rows,{mode:'speaker'}),rows.slice(0,3));
  assert.deepEqual(chapterScenes(rows,{mode:'all'}),rows);
});
