import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowRight,Heart,MapPin,PenLine,Shield,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import type {CombatLogEntry} from '../shared/types';
import {previewVitality} from '../shared/vitalityCorrection';
import './correctionReview.css';

function Change({before,after,ward=false}:{before:number;after:number;ward?:boolean}){
  const delta=after-before;
  return <div className="review-change">
    {ward?<Shield size={15}/>:<Heart size={15}/>}
    <span>{ward?'PV temporários':'Pontos de vida'}</span>
    <b>{before}</b><ArrowRight size={15}/><b>{after}</b>
    <em data-sign={Math.sign(delta)}>{delta>0?'+':''}{delta}</em>
  </div>;
}

export function CorrectionReview({entry,close}:{entry:CombatLogEntry;close:()=>void}){
  const {campaign,runGmCommand}=useCampaignFields('campaign','runGmCommand');
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const record=entry.vitality!;
  const [draft,edit]=useState(String(record.amount));
  const [busy,wait]=useState(false);
  const [error,warn]=useState('');
  useEffect(()=>{
    dialog.current?.showModal();
    input.current?.select();
  },[]);
  let plan:ReturnType<typeof previewVitality>|undefined;
  let issue='';
  const amount=Number(draft);
  try{plan=previewVitality(campaign,entry.id,record.revision,draft?amount:record.amount)}
  catch(e){issue=e instanceof Error?e.message:'Não foi possível conferir o alvo.'}
  const baseline=JSON.stringify([plan?.currentHp,plan?.tempBefore,plan?.currentMax,plan?.focus,plan?.dead,plan?.location,plan?.name]);
  const [seen,acknowledge]=useState(baseline);
  const changed=seen!==baseline;
  const heal=entry.category==='heal';
  const modifier=typeof record.affinity==='object'?'Tipos combinados':
    ({immune:'Imunidade',resistant:'Resistência',vulnerable:'Vulnerabilidade',normal:''})[record.affinity];
  async function submit(){
    if(!plan||busy||!draft||amount===record.amount)return;
    if(changed){acknowledge(baseline);warn('');return}
    wait(true);warn('');
    try{
      await runGmCommand({kind:'correct',entryId:entry.id,revision:record.revision,amount,preview:plan.stamp});
      close();
    }catch(e){warn(e instanceof Error?e.message:'Confira a conexão e tente novamente.')}
    finally{wait(false)}
  }
  return createPortal(<dialog className="correction-review" ref={dialog} aria-label="Conferir correção"
    onKeyDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <form onSubmit={e=>{e.preventDefault();void submit()}}>
      <header><PenLine size={16}/> Corrigir {heal?'cura':'dano'}
        <button type="button" aria-label="Fechar correção" disabled={busy} onClick={close}><X size={17}/></button>
      </header>
      <h2>{plan?.name??entry.actorName}</h2>
      {plan&&<>
        <p className="review-location"><MapPin size={13}/>{plan.location??'Ficha do herói'}</p>
        <label>Valor bruto
          <strong>{record.amount}</strong><ArrowRight size={15}/>
          <input ref={input} aria-label="Novo valor bruto" inputMode="numeric" value={draft} disabled={busy}
            onChange={e=>{if(/^\d{0,12}$/.test(e.target.value)){edit(e.target.value);warn('')}}}/>
        </label>
        {!heal&&modifier&&draft&&<p>{modifier} · {plan.effective} de dano após o ajuste</p>}
        {draft&&<div className="review-totals" aria-live="polite">
          <Change before={plan.currentHp} after={plan.hp}/>
          {(plan.tempBefore>0||plan.tempHp>0||record.tempBefore>0)&&<Change before={plan.tempBefore} after={plan.tempHp} ward/>}
        </div>}
        {draft&&plan.downed&&<p role="alert">O alvo ficará com 0 PV.{plan.focus?' A concentração em '+plan.focus+' será encerrada.':''}</p>}
        {draft&&plan.waking&&<p>O alvo voltará a ter PV{plan.character?' e os testes contra a morte serão zerados':''}.</p>}
        {plan.dead&&<p role="alert">O herói morreu. Corrigir o registro não o ressuscita.</p>}
        {draft&&amount!==record.amount&&!plan.hpChange&&plan.tempBefore===plan.tempHp&&<p>O registro muda, mas os PV atuais permanecem iguais.</p>}
        {changed&&<p role="alert">O alvo mudou durante a edição. Confira os valores atualizados.</p>}
        <p>Só a diferença será aplicada aos PV atuais. Os turnos seguintes permanecem registrados.</p>
      </>}
      {(issue||error)&&<p role="alert">{issue||error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
        {plan&&<button type="submit" className="rpg-btn-primary" disabled={busy||!draft||amount===record.amount}>
          {busy?'Registrando…':changed?'Revisar mudança':'Registrar correção'}</button>}
      </footer>
    </form>
  </dialog>,document.body);
}
