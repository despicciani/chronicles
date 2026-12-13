import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Hourglass,Square,X} from 'lucide-react';
import {closingEffects} from '../shared/combatClosure';
import type {CampaignState} from '../shared/types';
import './closeEncounter.css';

type Props={campaign:CampaignState;finish:(expire?:string[])=>void};

export function CloseEncounter({campaign,finish}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [review,setReview]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const rows=review?closingEffects(campaign):[];
  const stale=review!==JSON.stringify(rows);

  function open(){
    const effects=closingEffects(campaign);
    if(!effects.length)return finish();
    setReview(JSON.stringify(effects));
    setSelected([]);
    dialog.current?.showModal();
  }
  function confirm(){
    if(stale)return;
    dialog.current?.close();
    finish(selected);
  }
  return <>
    <button type="button" onClick={open}
      className="rpg-card w-7 h-7 rounded flex items-center justify-center text-[#d6575b] hover:border-[#9e2427]/70 cursor-pointer"
      title="Encerrar Combate" aria-label="Encerrar combate"><Square className="w-3 h-3"/></button>
    {createPortal(<dialog className="close-encounter" aria-label="Fim do combate" ref={dialog}
      onClose={e=>{if(!e.currentTarget.open)setReview('')}} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
      {review&&<>
        <header><Hourglass size={18}/> Rodada {campaign.combat.round}
          <button type="button" aria-label="Voltar ao combate" onClick={()=>dialog.current?.close()}><X size={18}/></button>
        </header>
        <h2>Fim do combate</h2>
        <p>Marque os efeitos que terminam agora. Os demais continuam sem prazo.</p>
        {stale?<div role="status">Os efeitos mudaram. Confira a lista atualizada.</div>:<>
          <div className="closing-choices">
            {rows.map(r=><label key={r.key}>
              <input type="checkbox" checked={selected.includes(r.key)} onChange={e=>setSelected(e.target.checked?
                [...selected,r.key]:selected.filter(k=>k!==r.key))}/>
              <span><strong>{r.label}</strong>{r.name}</span>
              <small>{r.rounds} {r.rounds===1?'rodada':'rodadas'}</small>
            </label>)}
          </div>
          <button type="button" className="closing-all" onClick={()=>setSelected(selected.length===rows.length?[]:rows.map(r=>r.key))}>
            {selected.length===rows.length?'Desmarcar todos':'Marcar todos'}
          </button>
        </>}
        <footer>
          <button type="button" className="rpg-card" onClick={()=>dialog.current?.close()}>Cancelar</button>
          {stale?<button type="button" className="rpg-btn-primary" onClick={()=>{setSelected([]);setReview(JSON.stringify(rows))}}>Revisar</button>:
            <button type="button" className="rpg-btn-primary" onClick={confirm}>{selected.length?
              'Encerrar combate e remover '+selected.length:'Encerrar e manter efeitos'}</button>}
        </footer>
      </>}
    </dialog>,document.body)}
  </>;
}
