import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseNotes,backupNotes,additions,findNotes} from '../src/shared/notebook';

const sample={id:'a',title:'Passagem',content:'A estátua indica o caminho.',updatedAt:1730000000000};
test('Cópias de cadernos não levam chaves do herói e conservam o conteúdo',()=>{
  const backup=backupNotes([sample]);
  const [note]=parseNotes(backup,true);
  assert.notEqual(note.id,sample.id);
  assert.deepEqual({...note,id:'a'},sample);
  assert.throws(()=>parseNotes(JSON.stringify([sample]),true));
  assert.throws(()=>parseNotes(JSON.stringify([sample,{...sample,content:null}])));
  assert.throws(()=>parseNotes('{"incompleto":'));
});
test('Pesquisa e mesclagem preservam notas de mesmo nome com versões diferentes',()=>{
  const updated={...sample,content:'A ponte caiu.'};
  assert.deepEqual(additions([sample],[sample,updated,updated]),[updated]);
  assert.equal(findNotes([sample,updated],'ESTATUA pass')[0].note,sample);
  assert.equal(findNotes([sample,updated],'outra').length,0);
  const [first,second]=parseNotes(JSON.stringify([sample,updated]));
  assert.notEqual(first.id,second.id);
});

import {readCopy,restoreNotebook,writeNotebook} from '../src/shared/notebookRecovery';
test('Cópia privada restaura só o original danificado e respeita edições em outra janela',()=>{
  const db=new Map<string,string>();
  const disk={getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>{db.set(k,v);},removeItem:(k:string)=>{db.delete(k);}};
  const raw=JSON.stringify([sample]);
  writeNotebook(disk,'a',raw);
  assert.equal(readCopy(disk,'b'),null);
  assert.equal(readCopy(disk,'a'),raw);
  assert.equal(restoreNotebook(disk,'a',raw,raw),false);
  disk.setItem('a','{');
  assert.equal(restoreNotebook(disk,'a','[',raw),false);
  assert.equal(restoreNotebook(disk,'a','{',raw),true);
  assert.equal(db.get('a'),raw);
  assert.ok([...db.values()].includes('{'));
  disk.setItem=(k,v)=>{if(!db.has(k))throw Error('quota');db.set(k,v);};
  disk.setItem('a','[');
  assert.throws(()=>restoreNotebook(disk,'a','[',raw));
  assert.equal(db.get('a'),'[');
});
