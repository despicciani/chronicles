import assert from 'node:assert/strict';
import {test} from 'node:test';
import {tableSearch} from '../src/utils/tableSearch';

const items=[
  {title:'Fogo de Fada',hint:'Magia',bookmark:'a'},
  {title:'Bola de Fogo',hint:'Magia · 8d6',bookmark:'b'},
  {title:'Som & Ambiente',hint:'Trilhas',bookmark:'soundboard'},
  {title:'Escudo do Mestre',hint:'Ferramentas',bookmark:'gm-shield'},
];
const search=(query:string,pins:string[]=[])=>tableSearch(items,query,pins).map(i=>i.bookmark);
test('commands handle reversed terms, accents, synonyms and one typo',()=>{
  assert.deepEqual(search('fogo bola'),['b']);
  assert.deepEqual(search('música'),['soundboard']);
  assert.deepEqual(search('pedir tsete'),['gm-shield']);
  assert.deepEqual(search('fogo 8d6'),['b']);
  assert.deepEqual(search('8d8'),[]);
  assert.deepEqual(search('fogz'),[]);
});
test('bookmarks never create missing commands or beat exact matches',()=>{
  assert.deepEqual(search('',['ghost','b','a']),['b','a','soundboard','gm-shield']);
  assert.deepEqual(search('fogo',['b']),['a','b']);
  assert.deepEqual(search('xyz',['a']),[]);
});
