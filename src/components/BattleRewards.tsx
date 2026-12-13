import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Feather,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {battlePreview} from '../shared/battleRewards';
import './battleRewards.css';

export function BattleRewards({id,onPaid}:{id:string;onPaid?:()=>void}){
  const {role,campaign,runGmCommand}=useCampaignFields('role','campaign','runGmCommand');
  const report=campaign.battleReports?.find(r=>r.id===id);
  const dialog=useRef<HTMLDialogElement>(null);
  const [amount,edit]=useState('150');
  const [ids,pick]=useState<string[]>([]);
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  if(!report?.reward||report.reward.skipXp)return null;
  const {paid,participants}=report.reward;
  if(paid)return <details className="battle-paid">
    <summary><Check size={14}/> +{paid.amount} XP por herói · {paid.recipients.length} {paid.recipients.length===1?'entrega':'entregas'}</summary>
    <p>{paid.recipients.map(h=>h.name+(h.level>h.before?' ↑ Nv. '+h.level:'')).join(' · ')}</p>
  </details>;
  if(role!=='gm')return null;
  const n=Number(amount);
  const {rows,recipients,stamp,valid}=battlePreview(campaign,report,ids,n);
  const choices=rows.map(h=>h.id);
  const fought=choices.filter(key=>participants.includes(key));
  const canPay=valid&&!busy;
  async function deliver(){
    if(!canPay)return;
    wait(true);warn('');
    try{
      await runGmCommand({kind:'battle-xp',reportId:id,heroIds:ids,amount:n,preview:stamp});
      onPaid?.();
      dialog.current?.close();
    }catch(e){warn(e instanceof Error?e.message:'Confira a conexão e a Crônica antes de tentar novamente.')}
    finally{wait(false)}
  }
  return <>
    <button className="battle-pay" type="button" disabled={!rows.length} onClick={()=>{
      pick(choices);warn('');dialog.current?.showModal();
    }}><Feather size={15}/>{rows.length?'Distribuir XP':'Sem heróis elegíveis'}</button>
    {createPortal(<dialog ref={dialog} className="battle-payout" aria-label="Distribuir experiência"
      onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onCancel={e=>{if(busy)e.preventDefault()}}>
      <header><Feather size={18}/> Experiência do combate
        <button type="button" aria-label="Cancelar entrega" disabled={busy} onClick={()=>dialog.current?.close()}><X size={18}/></button>
      </header>
      <label className="payout-amount">XP por herói
        <input aria-label="XP por herói" className="rpg-input" value={amount} inputMode="numeric" disabled={busy}
          onChange={e=>{if(/^\d{0,9}$/.test(e.target.value))edit(e.target.value)}}/>
      </label>
      <fieldset disabled={busy}>
        <legend>Quem recebe</legend>
        <div className="payout-presets">
          <button type="button" onClick={()=>pick(choices)}>Todos</button>
          <button type="button" disabled={!fought.length} onClick={()=>pick(fought)}>Na iniciativa</button>
          <button type="button" onClick={()=>pick([])}>Limpar</button>
        </div>
        <div className="payout-heroes">{rows.map(h=>{
          const checked=ids.includes(h.id);
          const levels=checked&&h.level>h.before;
          return <label key={h.id}>
            <input type="checkbox" checked={checked} onChange={e=>pick(e.target.checked?[...ids,h.id]:ids.filter(k=>k!==h.id))}/>
            <span>{h.name}{h.down&&<em> · 0 PV</em>}
              <small>{h.xp}{checked&&n>0?' → '+(h.xp+n):''} XP</small>
            </span>
            <strong data-level={levels}>Nv. {h.before}{levels?' → '+h.level:''}</strong>
          </label>;
        })}</div>
      </fieldset>
      <p>A entrega é única. Heróis vivos com 0 PV também podem receber.</p>
      {ids.length!==recipients.length&&<p role="alert">O grupo mudou. Escolha novamente quem recebe.</p>}
      {error&&<p role="alert">{error}</p>}
      <footer><span>{recipients.length} {recipients.length===1?'herói':'heróis'} · {recipients.length*n} XP</span>
        <button type="button" className="rpg-btn-primary" disabled={!canPay} onClick={deliver}>{busy?'Entregando…':'Confirmar entrega'}</button></footer>
    </dialog>,document.body)}
  </>;
}
