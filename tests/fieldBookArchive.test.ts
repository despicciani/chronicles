import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restoreBook,encodeBook,decodeBook} from '../src/utils/fieldBookArchive';
const owner={campaign:'m',role:'player',hero:'a'};
const row={clue:{id:'1',title:'Selo',sentAt:'12:01',imageUrl:'/uploads/seal.png'},note:'Cinzas',saved:1,quest:'q'};
const original={tracking:'q',evidence:[row]};
const text=encodeBook(owner,original);
test('private book requires same campaign, hero and role',()=>{
  for(const mismatch of [{role:'gm'},{campaign:'x'},{hero:'b'}])assert.throws(()=>decodeBook(text,{...owner,...mismatch}));
  assert.equal(decodeBook(text,owner).evidence[0].clue.imageUrl,row.clue.imageUrl);
});
test('reject damaged or duplicate records and skip unsafe links',()=>{
  for(const input of ['invalid','{}',text.replace('"Cinzas"','{}'),encodeBook(owner,{evidence:[row,row]})])assert.throws(()=>decodeBook(input,owner));
  for(const url of ['https://example.org/a.png','file:///folder','/uploads/../a.png']){
    const decoded=decodeBook(text.replace(row.clue.imageUrl,url),owner);
    assert.equal(decoded.omitted,1);assert.equal(decoded.evidence[0].clue.imageUrl,undefined);
  }
});
test('optional note merge is repeatable and protects local tracking and quest',()=>{
  const copy=decodeBook(text,owner);
  const current={tracking:'local',evidence:[{...row,quest:'current',note:'altar'}]};
  assert.deepEqual(restoreBook(current,copy,false),current);
  const result=restoreBook(current,copy,true);
  assert.equal(result.evidence[0].note,'altar\n\nCinzas');
  assert.equal(result.evidence[0].quest,'current');assert.equal(result.tracking,'local');
  assert.deepEqual(restoreBook(result,copy,true),result);
});

test('clue pins round-trip, merge once on the same image and reject invalid positions',()=>{
  const pin={x:.3,y:.72,label:'A torre'};
  const pack=(p:typeof pin)=>encodeBook(owner,{evidence:[{...row,pins:[p]}]});
  const copy=decodeBook(pack(pin),owner);
  assert.deepEqual(copy.evidence[0].pins,[pin]);
  for(const bad of [{x:-1},{y:2},{x:NaN},{label:' '},{label:'A'.repeat(161)}])
    assert.throws(()=>decodeBook(pack({...pin,...bad}),owner));
  assert.deepEqual(restoreBook(original,copy,false),original);
  const result=restoreBook(original,copy,true);
  assert.equal(result.evidence[0].note,'Cinzas');
  assert.deepEqual(result.evidence[0].pins,[pin]);
  assert.deepEqual(restoreBook(result,copy,true),result);
  const other={evidence:[{...row,clue:{...row.clue,imageUrl:'/uploads/other.png'}}]};
  assert.deepEqual(restoreBook(other,copy,true),other);
});

test('quest step belongs to the imported tracker and never overrides the current one',()=>{
  const saved=decodeBook(encodeBook(owner,{...original,objective:'tower'}),owner);
  assert.equal(restoreBook({evidence:[]},saved,false).objective,'tower');
  assert.equal(restoreBook({...original,objective:'bell'},saved,true).objective,'bell');
});
