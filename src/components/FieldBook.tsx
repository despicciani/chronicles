import {useState, useSyncExternalStore} from 'react';
import {BookMarked, Check, Compass, Feather, LockKeyhole, Search, Trash2, X} from 'lucide-react';
import type {HandoutPayload,QuestEntry} from '../shared/types';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {searchText} from '../utils/searchText';
import {ClueArtifact} from './ClueArtifact';

type Evidence={clue:HandoutPayload;note:string;quest?:string;saved:number};
type PersonalBook={evidence:Evidence[];tracking?:string};
const event='vigilia:fieldbook';
function subscribe(render:()=>void) {
  window.addEventListener(event,render);
  window.addEventListener('storage',render);
  return ()=>{window.removeEventListener(event,render);window.removeEventListener('storage',render);};
}
function useBook(){
  const {campaign,role,myPlayerId,myCharacter}=useCampaignFields('campaign','role','myPlayerId','myCharacter');
  const key='vigilia-fieldbook-'+JSON.stringify([campaign.id,role,myPlayerId,role==='gm'?null:myCharacter?.id]);
  const [error,setError]=useState('');
  const raw=useSyncExternalStore(subscribe,()=>{try{return localStorage.getItem(key);}catch{return null;}});
  const read=(value:string|null):PersonalBook=>{
    const result=value?JSON.parse(value):{evidence:[]};
    if(!Array.isArray(result.evidence))throw Error('invalid');
    return result;
  };
  let book:PersonalBook;
  try {book=read(raw);} catch {book={evidence:[]};}
  function save(change:(previous:PersonalBook)=>PersonalBook) {
    try {
      localStorage.setItem(key,JSON.stringify(change(read(localStorage.getItem(key)))));
      window.dispatchEvent(new Event(event));
      setError('');
      return true;
    } catch {setError('Não foi possível salvar no dispositivo. Confira o espaço disponível.');return false;}
  }
  return {book,save,error};
}

export function SaveClue({clue}:{clue:HandoutPayload}){
  const {book,save,error}=useBook();
  const stored=book.evidence.some(e=>e.clue.id===clue.id);
  return <div className="v-store">
    <button className="v-book-button" disabled={stored} onClick={()=>save(prev=>({...prev,evidence:[{clue,note:'',saved:Date.now()},...prev.evidence]}))}>
      {stored?<Check/>:<BookMarked/>}{stored?'Guardada neste computador':'Guardar nas minhas pistas'}
    </button>
    {error&&<small role="alert">{error}</small>}
  </div>;
}
export function FollowQuest({quest}:{quest:QuestEntry}){
  const {book,save,error}=useBook();
  const tracked=book.tracking===quest.id;
  return <div><button type="button" className="v-book-button" aria-pressed={tracked}
    onClick={()=>save(prev=>({...prev,tracking:tracked?undefined:quest.id}))}>
    <Compass/>{tracked?'Deixar de acompanhar':'Acompanhar no mapa'}
  </button>{error&&<small>{error}</small>}</div>;
}
export function QuestCompass({open}:{open:(id:string)=>void}){
  const {campaign}=useCampaignFields('campaign');
  const {book,save,error}=useBook();
  const quest=campaign.questLog?.find(q=>q.id===book.tracking&&q.status==='active');
  const [folded,fold]=useState(false);
  if(!quest||campaign.combat.active)return null;
  const objectives=quest.objectives||[];
  const next=objectives.find(o=>!o.completed);
  const linked=book.evidence.filter(e=>e.quest===quest.id).length;
  return <aside className="v-follow">
    <div><button title={folded?'Expandir objetivo':'Recolher objetivo'} onClick={()=>fold(!folded)}><Compass/>{quest.title}</button>
      <button aria-label="Deixar de acompanhar" onClick={()=>save(prev=>({...prev,tracking:undefined}))}><X/></button></div>
    {!folded&&<button className="v-step" onClick={()=>open(quest.id)} title="Ver diário da jornada">
      <span>{next?.text||(objectives.length?'Objetivos concluídos':quest.description)}</span>
      <small>{objectives.length?objectives.filter(o=>o.completed).length+'/'+objectives.length+' objetivos':'Ver missão'}{linked>0?' · '+linked+(linked===1?' pista':' pistas'):''}</small>
    </button>}
    {error&&<small>{error}</small>}
  </aside>;
}

export function FieldBook({close}:{close:()=>void}){
  const {campaign,resolveAssetUrl}=useCampaignFields('campaign','resolveAssetUrl');
  const {book,save,error}=useBook();
  const [term,search]=useState('');
  const [id,select]=useState('');
  const [quest,filter]=useState('');
  const [discard,confirm]=useState('');
  const quests=campaign.questLog||[];
  const rows=book.evidence.filter(e=>(!quest||e.quest===quest)&&searchText([e.clue.title,e.clue.text].join(' ')).includes(searchText(term)));
  const row=rows.find(e=>e.clue.id===id)||rows[0];
  const item=row?.clue;
  const update=(patch:Partial<Evidence>)=>save(prev=>({...prev,evidence:prev.evidence.map(e=>e.clue.id===item.id?{...e,...patch}:e)}));
  return <section className="v-journey">
    <header><BookMarked/>Minhas pistas<button aria-label="Fechar" onClick={close}><X/></button></header>
    <div className="v-pages">
      <aside>
        <label className="v-line"><Search/><input aria-label="Buscar pista" placeholder="Título ou texto da pista" value={term} onChange={e=>search(e.target.value)}/></label>
        <select aria-label="Filtrar por missão" value={quest} onChange={e=>filter(e.target.value)}>
          <option value="">Todas as missões</option>
          {quests.map(q=><option key={q.id} value={q.id}>{q.title}</option>)}
        </select>
        <small>Somente neste computador · {rows.length}</small>
        <nav>{rows.map(e=><button key={e.clue.id} aria-current={item?.id===e.clue.id} onClick={()=>{select(e.clue.id);confirm('');}}>
          {e.clue.recipientCharacterIds?.length||e.clue.targetPlayerName?<LockKeyhole/>:<Feather/>}
          <span>{e.clue.title||'Pista sem título'}<small>{new Date(e.saved).toLocaleDateString('pt-BR')} · {e.clue.sentAt}</small></span>
        </button>)}</nav>
      </aside>
      <article key={item?.id} className="v-evidence">
        {item?<><ClueArtifact {...item} imageUrl={resolveAssetUrl(item.imageUrl)}/>
          <label>Missão relacionada<select value={row.quest||''} onChange={e=>update({quest:e.target.value})}>
            <option value="">Sem vínculo</option>
            {quests.map(q=><option value={q.id} key={q.id}>{q.title}</option>)}
          </select></label>
          <label>Minhas deduções<textarea rows={4} placeholder="Teorias, perguntas, lugares para investigar…" defaultValue={row.note}
            onChange={e=>update({note:e.target.value})}/></label>
          {error&&<p role="alert">{error}</p>}
          <div className="v-line"><button onClick={()=>{
            if(discard!==item.id){confirm(item.id);return;}
            save(prev=>({...prev,evidence:prev.evidence.filter(e=>e.clue.id!==item.id)}));confirm('');
          }}><Trash2/>{discard===item.id?'Excluir pista e notas locais?':'Retirar do arquivo'}</button>
          {discard===item.id&&<button onClick={()=>confirm('')}>Cancelar</button>}</div>
        </>:<div className="v-empty"><Feather/>{book.evidence.length?'Nenhuma pista com esses filtros.':'Ao receber uma pista, escolha “Guardar nas minhas pistas” para reler e anotar aqui.'}</div>}
      </article>
    </div>
  </section>;
}
