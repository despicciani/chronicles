import {useEffect,useRef,useState} from 'react';
import {Castle,Check,ChevronDown,Compass,Feather,Flag,ScrollText,Signpost,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import type {QuestEntry} from '../shared/types';
import {useBook} from './FieldBook';
import './quest-trail.css';

const styles={
  principal:{name:'Missão principal',Icon:Castle,art:'keep'},
  secundaria:{name:'Missão secundária',Icon:Signpost,art:'moon'},
  guilda:{name:'Contrato da guilda',Icon:ScrollText,art:'forge'}
};

function Path({quest}:{quest:QuestEntry}){
  const rows=quest.objectives||[];
  if(!rows.length)return null;
  const done=rows.filter(o=>o.completed).length;
  return <span className="quest-path" role="progressbar" aria-label="Objetivos cumpridos" aria-valuemin={0}
    aria-valuemax={rows.length} aria-valuenow={done}>
    <i style={{width:done/rows.length*100+'%'}}/>
    {rows.length<16&&rows.map((o,i)=><b key={o.id} data-lit={i<done} style={{left:(i+1)/rows.length*100+'%'}}/>)}
  </span>;
}

export function QuestRibbon({quest}:{quest:QuestEntry}){
  const {name,Icon,art}=styles[quest.category]||styles.principal;
  const total=quest.objectives?.length||0;
  const done=quest.objectives?.filter(o=>o.completed).length||0;
  const state=quest.status==='completed'?'Concluída':quest.status==='failed'?'Falhou':
    total?done===total?'Objetivos cumpridos':done+' de '+total+' objetivos':'Em andamento';
  return <div className="quest-ribbon" data-kind={quest.category} data-state={quest.status}>
    <img src={'/vignettes/'+art+'.svg'} alt=""/>
    <Icon/><div><strong>{name}</strong><small>{state}</small></div>
    <Path quest={quest}/>
  </div>;
}

export function FollowQuest({quest}:{quest:QuestEntry}){
  const {book,save,error}=useBook();
  const tracked=book.tracking===quest.id;
  const pending=(quest.objectives||[]).filter(o=>!o.completed);
  return <div className="quest-watch">
    <button type="button" className="v-book-button" aria-pressed={tracked}
      onClick={()=>save(prev=>({...prev,tracking:tracked?undefined:quest.id,objective:undefined}))}>
      <Compass/>{tracked?'Deixar de acompanhar':'Acompanhar no mapa'}
    </button>
    {tracked&&pending.length>0&&<label>Objetivo no meu mapa
      <select value={pending.some(o=>o.id===book.objective)?book.objective:''}
        onChange={e=>{const id=e.target.value;save(prev=>({...prev,tracking:quest.id,objective:id||undefined}));}}>
        <option value="">Primeiro pendente</option>
        {pending.map(o=><option key={o.id} value={o.id}>{o.text}</option>)}
      </select>
    </label>}
    {error&&<small role="alert">{error}</small>}
  </div>;
}

// Compare snapshots only while this player is following this quest on the map.
function useMilestone(quest?:QuestEntry){
  const [notice,setNotice]=useState<{label:string;quest:string}>();
  const last=useRef<QuestEntry>();
  useEffect(()=>{
    const before=last.current;
    last.current=quest;
    if(!quest||!before||before.id!==quest.id){setNotice(undefined);return;}
    const pending=new Set((before.objectives||[]).filter(o=>!o.completed).map(o=>o.id));
    const advanced=(quest.objectives||[]).filter(o=>o.completed&&pending.has(o.id));
    if(advanced.length)setNotice({quest:quest.id,label:advanced.length>1?advanced.length+' objetivos cumpridos':advanced[0].text});
    else if((before.objectives||[]).some(o=>o.completed&&quest.objectives?.some(t=>t.id===o.id&&!t.completed)))setNotice(undefined);
  },[quest]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(undefined),4800);
    return ()=>clearTimeout(timer);
  },[notice]);
  return notice?.quest===quest?.id?notice?.label:undefined;
}

export function QuestCompass({open}:{open:(id:string)=>void}){
  const {campaign}=useCampaignFields('campaign');
  const {book,save,error,key}=useBook();
  const quest=campaign.combat.active?undefined:campaign.questLog?.find(q=>q.id===book.tracking&&q.status==='active');
  const notice=useMilestone(quest);
  const [folded,fold]=useState(false);
  const [panel,expand]=useState('');
  if(!quest)return null;
  const {Icon,art}=styles[quest.category]||styles.principal;
  const objectives=quest.objectives||[];
  const pending=objectives.filter(o=>!o.completed);
  const next=pending.find(o=>o.id===book.objective)||pending[0];
  const linked=book.evidence.filter(e=>e.quest===quest.id);
  const panelKey=JSON.stringify([key,quest.id]);
  const expanded=panel===panelKey;
  return <aside className="v-follow quest-compass" data-kind={quest.category}>
    <div className="quest-banner">
      <img src={'/vignettes/'+art+'.svg'} alt=""/>
      <button title={folded?'Expandir objetivo':'Recolher objetivo'} aria-expanded={!folded} onClick={()=>fold(!folded)}>
        <Icon/><span>{quest.title}</span>
      </button>
      <button aria-label="Deixar de acompanhar" onClick={()=>save(prev=>({...prev,tracking:undefined,objective:undefined}))}><X/></button>
    </div>
    <Path quest={quest}/>
    {!folded&&<>
      {notice&&<p className="quest-milestone" role="status" key={notice}><Check/><span>Concluído · {notice}</span></p>}
      <button className="v-step" onClick={()=>open(quest.id)} title="Ver diário da jornada">
        <span key={next?.id}>{next?.text||(objectives.length?'Objetivos cumpridos':quest.description)}</span>
        <small>{objectives.length?(objectives.length-pending.length)+'/'+objectives.length+' objetivos':'Ver missão'}{linked.length>0?' · '+linked.length+(linked.length===1?' pista':' pistas'):''}</small>
      </button>
      {(pending.length>1||linked.length>0)&&<button className="quest-fold" aria-expanded={expanded}
        onClick={()=>expand(expanded?'':panelKey)}><Compass/>{linked.length?'Objetivos e pistas':'Escolher objetivo'}<ChevronDown/></button>}
      {expanded&&<section className="quest-links">
        {pending.map(o=><button key={o.id} type="button" aria-pressed={next?.id===o.id} onClick={()=>{
          if(save(prev=>({...prev,tracking:quest.id,objective:o.id})))expand('');
        }}><Flag/>{o.text}</button>)}
        {linked.length>0&&<small>Minhas pistas</small>}
        {linked.map(({clue})=><button type="button" key={clue.id}
          onClick={()=>window.dispatchEvent(new CustomEvent('vigilia:inspect-clue',{detail:clue.id}))}>
          <Feather/>{clue.title||'Pista sem título'}
        </button>)}
      </section>}
    </>}
    {error&&<small role="alert">{error}</small>}
  </aside>;
}
