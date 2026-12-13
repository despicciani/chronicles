import {ChevronDown,ChevronUp,Droplet,Heart,Shield,Star,X} from 'lucide-react';
import {AbilityIcon} from './AbilityIcon';
import {useEffect,useRef,useState} from 'react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import type {Character} from '../shared/types';
import {levelSummary} from '../shared/levelSummary';
import './level-notice.css';

type Advancement=ReturnType<typeof levelSummary>;
const emblems={hp:Heart,mp:Droplet,prof:Shield};

export function PlayerLevelUpNotice(){
  const {campaign,role,myCharacter,serverUrl}=useCampaignFields('campaign','role','myCharacter','serverUrl');
  if(role!=='player'||!myCharacter)return null;
  return <HeroNotice key={JSON.stringify([serverUrl,campaign.id,myCharacter.id])} hero={myCharacter}/>;
}

function HeroNotice({hero}:{hero:Character}){
  const {campaign,resolveAssetUrl,activeDuel,activeCutIn,sceneView,activeHandout,pendingManualRoll,latestRollForOverlay}=
    useCampaignFields('campaign','resolveAssetUrl','activeDuel','activeCutIn','sceneView','activeHandout','pendingManualRoll','latestRollForOverlay');
  const previous=useRef(hero);
  const [notices,setNotices]=useState<Advancement[]>([]);
  const [compact,fold]=useState<boolean>();
  useEffect(()=>{
    const before=previous.current;
    previous.current=hero;
    if(hero.level===before.level)return;
    if(hero.level<before.level){
      setNotices(queue=>queue.filter(n=>n.level<=hero.level));
      fold(undefined);
      return;
    }
    const next=levelSummary(before,hero,campaign);
    setNotices(queue=>[...queue,next]);
  },[hero,campaign]);

  const n=notices[0];
  if(!n||activeDuel||activeCutIn||sceneView||activeHandout||pendingManualRoll||latestRollForOverlay)return null;
  const collapsed=compact??campaign.combat.active;
  const count=n.techniques.length;
  return <aside key={n.level} className="level-notice" data-combat={campaign.combat.active} aria-label="Avanço de nível" data-compact={collapsed}>
    <header>
      <img src="/vignettes/ascent.svg" alt=""/>
      <div className="level-seal" aria-hidden="true">
        <svg viewBox="0 0 76 84">
          <path d="M38 3 61 16V42Q61 61 38 77Q15 61 15 42V16Z" fill="#19141c" stroke="#dfa85e"/>
          <path d="M38 9 56 19V42Q56 58 38 71Q20 58 20 42V19Z" fill="none" stroke="#916a42"/>
          <path fill="currentColor" d="m38 0 4 12-4 6-4-6ZM11 34 1 19l10 6zm0 13L0 35l11 5zm4 11L4 49l9 3zm50-24 10-15-10 6zm0 13 11-12-11 5zm-4 11 11-9-9 3zM38 84l-4-12 4-6 4 6Z"/>
        </svg>
        <b>{n.level}</b>
      </div>
      <div aria-live="polite"><small>Nível {n.from} → {n.level}{notices.length>1?' · +'+(notices.length-1)+' na fila':''}</small>
        <h3>{hero.name}</h3>
        {collapsed&&count>0&&<span>{count===1?'1 técnica nova':count+' técnicas novas'}</span>}
      </div>
      <button className="level-dismiss" type="button" aria-label="Fechar aviso de nível" onClick={()=>{fold(undefined);setNotices(q=>q.slice(1))}}><X/></button>
      <button type="button" aria-expanded={!collapsed} aria-label={collapsed?'Ver evolução':'Recolher evolução'} onClick={()=>fold(!collapsed)}>
        {collapsed?<ChevronDown/>:<ChevronUp/>}
      </button>
    </header>
    {!collapsed&&<section>
      {n.changes.length>0&&<div className="level-changes">{n.changes.map(([key,label,old,value])=>{
        const Icon=emblems[key];
        return <span key={key}><small><Icon/>{label}</small>{old} → <b>{value}</b></span>;
      })}</div>}
      {n.points>0&&<p className="level-points"><Star/>{n.points===1?'1 ponto de atributo disponível':n.points+' pontos de atributo disponíveis'}</p>}
      {count>0&&<>
        <h4>{count===1?'Técnica aprendida':'Técnicas aprendidas'}</h4>
        <dl>{n.techniques.map(t=><div key={t.id}>
          <dt><AbilityIcon resolveAssetUrl={resolveAssetUrl} ability={t.ability} size={21}/>{t.name}</dt>
          <dd>{t.description}</dd><dd className="level-cost">{t.facts}</dd>
        </div>)}</dl>
      </>}
      <footer>
        <small>{n.xp.toLocaleString('pt-BR')} XP</small>
        <small>{n.target===null?'Nível máximo':'Nível '+(n.level+1)+' · '+n.target.toLocaleString('pt-BR')+' XP'}</small>
        <span><i style={{width:n.fraction*100+'%'}}/></span>
      </footer>
      {notices.length>1&&<button className="level-next" onClick={()=>setNotices(q=>q.slice(1))}>Ver nível {notices[1].level} →</button>}
    </section>}
  </aside>;
}
