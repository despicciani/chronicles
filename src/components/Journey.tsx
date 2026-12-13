import { JourneyIndex,JourneyTabs } from './JourneyIndex';
import { chapterScenes,type Chapter } from '../utils/journeyLinks';
import { JourneyLinks } from './JourneyLinks';
import { Recap } from './Recap';
import { FollowQuest, QuestRibbon } from './QuestTrail';
import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, Bookmark, Check, Circle, Compass, Undo2, X } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { searchText } from '../utils/searchText';
import { SceneArt } from './Interlude';

export function Journey({close,initial,objective,recap}:{recap?:boolean;close:()=>void;initial?:string;objective?:string}) {
  const [editing,compose]=useState(!!recap);
  const target=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const details=target.current;
    if(!details)return;
    details.open=true;
    const frame=requestAnimationFrame(()=>details.scrollIntoView({block:'nearest'}));
    return ()=>cancelAnimationFrame(frame);
  },[objective]);
  const {campaign,role}=useCampaignFields('campaign','role');
  const key='vigilia-bookmarks-'+campaign.id;
  const [marks,setMarks]=useState<string[]>(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key)||'[]');
      return Array.isArray(saved)?saved:[];
    } catch {return [];}
  });
  const [error,setError]=useState(false);
  const [pinned,setPinned]=useState(false);
  const [query,setQuery]=useState('');
  const [selection,select]=useState(initial);
  const term=searchText(query);
  const quests=(campaign.questLog||[]).filter(q=>q.status==='active');
  const all=(campaign.sceneMemories||[]).slice().reverse();
  const [chapter,change]=useState<Chapter>({mode:'all'});
  const filtered=all.filter(m=>(!pinned||marks.includes(m.id)) && searchText([m.title,m.place,m.speaker,m.text,...m.options].join(' ')).includes(term));
  const indexed=chapterScenes(filtered,{mode:chapter.mode});
  const matches=chapterScenes(indexed,chapter);
  const entry=matches.find(m=>m.id===selection)||matches[0];
  const position=entry?matches.indexOf(entry):-1;
  const older=matches[position+1],newer=matches[position-1];
  const votes=entry?.totals?.reduce((sum,count)=>sum+count,0)||0;
  const [history,setHistory]=useState<{id:string;query:string;pinned:boolean;chapter:Chapter}[]>([]);
  const trail=history.filter(step=>all.some(m=>m.id===step.id));
  const prior=trail.at(-1);
  const nav=useRef<HTMLElement>(null);
  useEffect(()=>{
    const current=nav.current?.querySelector<HTMLElement>('[aria-current=true]');
    if(current)current.scrollIntoView({block:'nearest'});
    else if(nav.current)nav.current.scrollTop=0;
  },[entry?.id,editing,chapter]);
  function visit(id:string){
    if(!entry)return;
    setHistory([...trail.slice(-49),{id:entry.id,query,pinned,chapter}]);
    if(!matches.some(m=>m.id===id)){
      change({mode:'all'});
      if(!filtered.some(m=>m.id===id)){setPinned(false);setQuery('');}
    }
    select(id);
  }
  function back(){
    if(!prior)return;
    setHistory(trail.slice(0,-1));
    change(prior.chapter);
    setQuery(prior.query);
    setPinned(prior.pinned&&marks.includes(prior.id));
    select(prior.id);
  }
  function toggle(id:string) {
    const next=marks.includes(id)?marks.filter(item=>item!==id):[...marks,id];
    setMarks(next);
    try {localStorage.setItem(key,JSON.stringify(next));setError(false);} catch {setError(true);}
  }
  if(editing&&role==='gm')return <Recap key={campaign.id} anchorId={entry?.id} marks={marks} initialQuery={query} close={close} back={()=>compose(false)}/>;
  return <section className="v-journey journey-volume">
    <header><BookOpen/>Diário da jornada<button aria-label="Fechar" onClick={close}><X/></button></header>
    <div className="v-pages">
      <aside>
        {role==='gm'&&all.length>0&&<button className="v-recap-start" onClick={()=>compose(true)}><BookOpen/>Preparar resumo</button>}
        <div className="v-line">
          <input placeholder="Cena, lugar ou personagem" value={query} aria-label="Pesquisar cenas" type="search" onChange={e=>setQuery(e.target.value)}/>
          <button aria-label="Só marcadas" title="Só marcadas neste computador" aria-pressed={pinned} onClick={()=>setPinned(!pinned)}><Bookmark/></button>
        </div>
        <JourneyTabs chapter={chapter} change={change}/>
        <small role="status">{matches.length} de {all.length} {all.length===1?'cena':'cenas'} · últimas 100</small>
        {prior&&<button className="journey-back" onClick={back}><Undo2/>Voltar a {all.find(m=>m.id===prior.id)?.title}</button>}
        <nav ref={nav} aria-label="Índice de cenas">
          <JourneyIndex chapter={chapter} change={change} scenes={indexed} current={entry?.id} marks={marks} select={select}/>
          {!matches.length&&all.length>0&&<button className="leaf-reset" onClick={()=>{change({mode:'all'});setPinned(false);setQuery('');}}>Ver todas as cenas</button>}
        </nav>
        {entry&&matches.length>1&&(chapter.group||chapter.mode==='choices')&&
          <div className="leaf-turn" role="group" aria-label="Percorrer cenas filtradas">
            <button type="button" aria-label="Cena mais antiga" title={older?.title||'Início'} disabled={!older} onClick={()=>select(older.id)}><ChevronLeft/></button>
            <span aria-live="polite">Cena {matches.length-position} de {matches.length}
              <small>{new Date(entry.timestamp).toLocaleDateString('pt-BR')}</small>
            </span>
            <button type="button" aria-label="Cena mais recente" title={newer?.title||'Fim'} disabled={!newer} onClick={()=>select(newer.id)}><ChevronRight/></button>
          </div>}
      </aside>
      <article key={entry?.id||'none'}>
        {entry?<><SceneArt draft={entry}/>
          <div className="v-page-body">
            <div className="v-line">
              <strong>{entry.totals?'Decisão do grupo':entry.options.length?'Escolhas apresentadas':'Narração'}</strong>
              <button aria-pressed={marks.includes(entry.id)} onClick={()=>toggle(entry.id)}><Bookmark/>{marks.includes(entry.id)?'Marcada':'Marcar'}</button>
            </div>
            {error&&<small>Marca disponível só até fechar o diário.</small>}
            {entry.options.map((label,i)=><div className="v-outcome" data-picked={entry.choice===i} key={i}>
              {entry.totals&&votes>0&&<i aria-hidden="true" style={{width:(entry.totals[i]||0)/votes*100+'%'}}/>}
              {entry.choice===i?<Check aria-label="Caminho escolhido"/>:<Circle/>}<span>{label}</span>
              {entry.totals&&<b>{entry.totals[i]} {entry.totals[i]===1?'voto':'votos'}</b>}
            </div>)}
            <JourneyLinks archive={all} entry={entry} visit={visit}/>
          </div></>:<div className="v-empty"><BookOpen/>{all.length?'Nenhuma cena com esses filtros.':'Sua primeira cena aparecerá aqui quando o mestre a apresentar.'}</div>}
        {quests.length>0 && <section className="v-page-body v-quests">
          <strong><Compass/>Missões em andamento</strong>
          {quests.map(q=><details key={q.id} ref={q.id===objective?target:undefined}>
            <summary>{q.title} {q.objectives?.length>0&&<small>{q.objectives.filter(o=>o.completed).length}/{q.objectives.length}</small>}</summary>
            <QuestRibbon quest={q}/><p>{q.description}</p><FollowQuest quest={q}/>
            {q.objectives?.map(o=><p className="v-line" key={o.id}>{o.completed?<Check/>:<Circle/>}{o.text}</p>)}
          </details>)}
        </section>}
      </article>
    </div>
  </section>;
}
