import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Trophy,X,Bookmark,Search,Feather,Check} from 'lucide-react';
import type {CombatMvpSummary} from '../shared/types';
import {matchesReport,pendingReward,type ArchiveCommand} from '../shared/battleArchive';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {BattleReport} from './BattleReport';
import {BattleRewards} from './BattleRewards';
import './battleArchive.css';

function caption(r:CombatMvpSummary){
  const time=r.endedAt?new Date(r.endedAt).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
  return time+' · '+r.rounds+(r.rounds===1?' rodada':' rodadas');
}

function RecordPage({report:r,title,reset}:{report:CombatMvpSummary;title:string;reset:()=>void}){
  const {role,runGmCommand}=useCampaignFields('role','runGmCommand');
  const [draft,edit]=useState<string|null>(null);
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const gm=role==='gm';
  async function save(change:ArchiveCommand['edit']){
    wait(true);warn('');
    try{
      await runGmCommand({kind:'battle-archive',reportId:r.id,revision:r.archiveRevision??0,edit:change});
      edit(null);reset();
    }catch(e){warn(e instanceof Error?e.message:'Não foi possível atualizar o combate.')}
    finally{wait(false)}
  }
  return <section className="archive-page">
    {draft!==null?<form onSubmit={e=>{e.preventDefault();if(!busy)void save({title:draft})}}>
      <label>Título visível para toda a mesa
        <input autoFocus value={draft} maxLength={70} onChange={e=>edit(e.target.value)}
          placeholder="Nome do combate" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();edit(null)}}}/>
      </label>
      <button disabled={busy} aria-label="Salvar título"><Check size={16}/></button>
      <button type="button" aria-label="Cancelar edição" disabled={busy} onClick={()=>edit(null)}><X size={16}/></button>
    </form>:<div className="archive-heading">
      <h3>{title}</h3>
      {gm&&<>
        <button type="button" disabled={busy} aria-label="Editar título" title="Editar título" onClick={()=>edit(r.title??'')}><Feather size={16}/></button>
        <button type="button" disabled={busy} aria-label="Fixar combate" aria-pressed={!!r.pinned}
          title={r.pinned?'Desafixar':'Manter no histórico'} onClick={()=>save({pinned:!r.pinned})}><Bookmark fill={r.pinned?'currentColor':'none'} size={16}/></button>
      </>}
    </div>}
    <div className="battle-date">{caption(r)} · {r.enemiesDefeated} {r.enemiesDefeated===1?'inimigo derrotado':'inimigos derrotados'}</div>
    {error&&<p role="alert">{error}</p>}
    <BattleReport summary={r} displayName={name=>name}/>
    <div className="archive-rewards">
      <BattleRewards id={r.id} onPaid={reset}/>
      {gm&&!!r.reward?.eligible.length&&!r.reward.paid&&
        <button type="button" className="skip-reward" disabled={busy||draft!==null}
          onClick={()=>save({skipXp:!r.reward?.skipXp})}>{r.reward.skipXp?'Reabrir entrega de XP':'Marcar sem XP'}</button>}
    </div>
    <p>O dano inclui PV temporários. A cura conta só os PV recuperados.</p>
  </section>;
}

export function BattleArchive({reports}:{reports:CombatMvpSummary[]}){
  const {role}=useCampaignFields('role');
  const [id,select]=useState('');
  const [query,search]=useState('');
  const [filter,show]=useState<'all'|'pinned'|'xp'>('all');
  const dialog=useRef<HTMLDialogElement>(null);
  const gm=role==='gm';
  if(!reports.length)return null;
  const pending=gm?reports.filter(pendingReward).length:0;
  const visible=reports.filter(r=>(filter==='all'||(filter==='pinned'?r.pinned:gm&&pendingReward(r)))&&matchesReport(r,query));
  const current=visible.find(r=>r.id===id)??visible[0];
  const title=(r:CombatMvpSummary)=>r.title||(r.endedAt?'Combate de '+new Date(r.endedAt).toLocaleDateString('pt-BR'):'Combate anterior');
  function reset(){search('');show('all')}
  return <>
    <button type="button" className="archive-trophy" title={pending?'Resumo dos combates · XP pendente em '+pending:'Resumo dos combates'}
      aria-label="Resumo dos combates" onClick={()=>{reset();select(reports[0].id);dialog.current?.showModal()}}>
      <Trophy size={15}/>{pending>0&&<i/>}
    </button>
    {createPortal(<dialog className="battle-archive" ref={dialog} aria-label="Resumo dos combates"
      onKeyDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target===dialog.current)dialog.current.close()}}>
      <article>
        <header><Trophy size={18}/><h2>Memória dos combates</h2>
          <button type="button" aria-label="Fechar resumo" onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
        <div className="archive-layout">
          <nav aria-label="Escolher combate">
            <label><Search size={15}/><input type="search" aria-label="Buscar combate" placeholder="Título ou participante" value={query} onChange={e=>search(e.target.value)}/></label>
            <div className="archive-tabs">
              <button type="button" aria-pressed={filter==='all'} onClick={()=>show('all')}>Todos</button>
              <button type="button" aria-pressed={filter==='pinned'} onClick={()=>show('pinned')}>Fixados</button>
              {gm&&<button type="button" aria-pressed={filter==='xp'} onClick={()=>show('xp')}>XP pendente · {pending}</button>}
            </div>
            <div className="archive-list">{visible.map(r=><button type="button" key={r.id} aria-current={current===r} onClick={()=>select(r.id)}>
              <strong>{r.pinned&&<Bookmark size={12} fill="currentColor"/>}{title(r)}</strong>
              <small>{caption(r)}</small>
              {gm&&pendingReward(r)&&<em>XP pendente</em>}
            </button>)}</div>
            <p>{gm?'Os 8 mais recentes, os fixados e os que aguardam XP.':'O mestre pode fixar combates para o grupo.'}</p>
          </nav>
          {current?<RecordPage key={current.id} report={current} title={title(current)} reset={()=>{select(current.id);reset()}}/>:
            <div className="archive-empty">Nenhum combate encontrado.<button type="button" onClick={reset}>Ver todos</button></div>}
        </div>
      </article>
    </dialog>,document.body)}
  </>;
}
