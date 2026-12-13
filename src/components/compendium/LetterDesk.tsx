import {useEffect,useState} from 'react';
import {BookOpen,Feather,Mail,RotateCcw,Stamp,Users} from 'lucide-react';
import type {CampaignState,ItemDef} from '../../shared/types';
import {letterBody,LetterReader} from '../LetterReader';
import './letterDesk.css';

type Draft={base:string;text:string};
// Drafts survive switching entries and closing the book, only in this renderer.
const drafts=new Map<string,Draft>();
type Props={campaign:CampaignState;item:ItemDef;src?:string;write:(base:string,next:string)=>void};

export function LetterDesk({campaign,item,src,write}:Props){
  const id=JSON.stringify(['letter-desk',campaign.id,item.id]);
  const live=item.letterText??'';
  const [draft,setDraft]=useState(()=>drafts.get(id));
  const [preview,show]=useState<'edited'|'live'>();
  const [discard,ask]=useState(false);
  const [submitted,submit]=useState<Draft>();
  const text=draft?.text??live;
  const stale=draft&&draft.base!==live;
  const holders=campaign.characters.filter(h=>h.inventory.some(e=>e.itemId===item.id&&e.quantity>0));
  function remember(next?:Draft){
    if(next)drafts.set(id,next);else drafts.delete(id);
    setDraft(next);ask(false);submit(undefined);
  }
  useEffect(()=>{
    if(submitted&&submitted===draft&&live===submitted.text){
      drafts.delete(id);
      setDraft(undefined);submit(undefined);
    }
  },[submitted,draft,id,live]);
  const words=text.match(/\S+/gu)?.length||0;
  return <section className="letter-desk" data-draft={!!draft} aria-label="Escrita da carta">
    <header><Feather/><div><h5>{draft?'Rascunho local':'Texto da carta'}</h5>
      <span>{draft?'Nesta janela até fechar o jogo':'Edição direta em todas as cópias'}</span></div>
      {!draft&&<button type="button" onClick={()=>remember({base:live,text:live})}><Feather/>Criar rascunho</button>}
    </header>
    <textarea aria-label={draft?'Rascunho da carta':'Texto da carta'} value={text} rows={6}
      placeholder="Escreva a carta, diário ou bilhete…"
      onChange={e=>draft?remember({...draft,text:e.target.value}):write(live,e.target.value)}/>
    <div className="desk-info">
      <span><Users/>{holders.length?'Em posse de '+holders.map(h=>h.name).join(' · '):'Nenhum herói com esta carta'}</span>
      <span>{words} {words===1?'palavra':'palavras'}</span>
    </div>
    {!text.trim()&&<p>A leitura usará {item.description?'a descrição do item':'“Pergaminho em branco.”'}.</p>}
    {stale&&<aside role="alert">
      <p>O texto da campanha mudou enquanto você escrevia. Confira a versão atual antes de substituir.</p>
      <button type="button" onClick={()=>show('live')}><BookOpen/>Ler versão atual</button>
      <button type="button" onClick={()=>remember({base:live,text})}>Manter meu rascunho</button>
    </aside>}
    <footer>
      <button type="button" onClick={()=>show('edited')}><Mail/>Ver como jogador</button>
      {draft&&<>
        <button type="button" onClick={()=>draft.text===draft.base?remember():ask(true)}><RotateCcw/>Descartar</button>
        <button type="button" className="desk-apply" disabled={!!stale||text===live}
          onClick={()=>{submit(draft);write(draft.base,draft.text)}}><Stamp/>Aplicar a todas as cópias</button>
      </>}
    </footer>
    {discard&&<aside role="alert"><p>Descartar o rascunho e voltar ao texto da campanha?</p>
      <button type="button" onClick={()=>ask(false)}>Continuar escrevendo</button>
      <button type="button" onClick={()=>remember()}>Descartar rascunho</button>
    </aside>}
    {preview&&<LetterReader preview title={item.name||'Carta'} text={letterBody(preview==='live'?live:text,item.description)}
      src={src} bookmark={id+preview} close={()=>show(undefined)}/>}
  </section>;
}
