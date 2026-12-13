import {BattleRewards} from './BattleRewards';
import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Trophy,X} from 'lucide-react';
import type {CombatMvpSummary} from '../shared/types';
import {BattleReport} from './BattleReport';
import './battleArchive.css';

function caption(report:CombatMvpSummary){
  const time=report.endedAt?new Date(report.endedAt).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
  return time+' · '+report.rounds+(report.rounds===1?' rodada':' rodadas');
}

export function BattleArchive({reports}:{reports:CombatMvpSummary[]}){
  const [id,select]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const current=reports.find(r=>r.id===id)??reports[0];
  if(!current)return null;
  return <>
    <button type="button" className="archive-trophy" title="Resumo dos combates" aria-label="Resumo dos combates"
      onClick={()=>{select(reports[0].id);dialog.current?.showModal()}}><Trophy size={15}/></button>
    {createPortal(<dialog className="battle-archive" ref={dialog} aria-label="Resumo dos combates"
      onKeyDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target===dialog.current)dialog.current.close()}}>
      <article>
        <header><Trophy size={18}/><h2>Memória dos combates</h2>
          <button type="button" aria-label="Fechar resumo" onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
        <div className="battle-date">
          <select aria-label="Escolher combate" value={current.id} onChange={e=>select(e.target.value)}>
            {reports.map((r,i)=><option key={r.id} value={r.id}>{i===0?'Último':('#'+(reports.length-i))} · {caption(r)}</option>)}
          </select>
          <span>{current.enemiesDefeated} {current.enemiesDefeated===1?'inimigo derrotado':'inimigos derrotados'}</span>
        </div>
        <BattleReport key={current.id} summary={current} displayName={name=>name}/>
        <BattleRewards key={current.id+'-xp'} id={current.id}/>
        <p>Registro ao fim do combate. O dano inclui PV temporários. A cura conta só os PV recuperados.</p>
      </article>
    </dialog>,document.body)}
  </>;
}
