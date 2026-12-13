import {useState} from 'react';
import {Heart,HeartPulse,Shield,Swords,Undo2} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {creatureStatPlan,editCreatureStat,type CreatureScope,type CreatureStat} from '../shared/creatureVitals';
import type {MapToken} from '../shared/types';
import './creatureVitals.css';

type Props={scope:CreatureScope;stat:CreatureStat;value:number;className?:string;disabled?:boolean};
export function CreatureStatInput(props:Props){
  const {scope,stat,value}=props;
  return <StatDraft key={JSON.stringify([scope,stat,value])} {...props}/>;
}

function StatDraft({scope,stat,value,className,disabled}:Props){
  const {campaign,updateCampaign,role}=useCampaignFields('campaign','updateCampaign','role');
  const [draft,setDraft]=useState(String(value));
  const [review,setReview]=useState('');
  const [warning,setWarning]=useState('');
  const label=(stat==='maxHp'?'PV máximos':'CA')+(scope.tokenId?' deste token':' da ficha');
  function cancel(){setDraft(String(value));setReview('');setWarning('')}
  function commit(confirmed=false){
    if(role!=='gm'||disabled)return;
    const n=Number(draft);
    if(!Number.isSafeInteger(n)||n<1||n===value)return cancel();
    const plan=creatureStatPlan(campaign,scope,stat,n);
    if(!plan)return cancel();
    if(plan.loss && (!confirmed||review!==plan.stamp)){
      setReview(plan.stamp);
      setWarning(scope.tokenId?'O token perderá '+plan.loss+' PV.':
        plan.affected===1?'Uma criatura perderá '+plan.loss+' PV.':plan.affected+' criaturas perderão '+plan.loss+' PV ao todo.');
      return;
    }
    let stale=false;
    updateCampaign(prev=>{
      const next=editCreatureStat(prev,scope,stat,n,plan.stamp);
      stale=prev===next;
      return next;
    });
    cancel();
    if(stale)setWarning('Os dados mudaram. Confira o valor novamente.');
  }
  return <>
    <input aria-label={label} type="number" min={1} step={1} className={className}
      disabled={disabled||role!=='gm'} value={draft}
      onChange={e=>{setDraft(e.target.value);setWarning('');setReview('')}}
      onBlur={()=>commit()}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel()}
      }}/>
    {warning&&<div className="creature-stat-warning" role="alert">{warning}
      {review&&<div><button type="button" onClick={()=>commit(true)}>Reduzir PV</button>
        <button type="button" onClick={cancel}>Cancelar</button></div>}
    </div>}
  </>;
}

export function CreatureVitals({token,scope,baseDefense}:{token:MapToken;scope:CreatureScope;baseDefense:number}){
  const {applyDamage,updateCampaign,campaign,isConnected}=useCampaignFields('applyDamage','updateCampaign','campaign','isConnected');
  const [amount,change]=useState('5');
  const n=Number(amount);
  const valid=isConnected&&Number.isSafeInteger(n)&&n>0;
  const delta=(heal:boolean)=>{
    if(!valid)return;
    applyDamage(token.id,n,heal,undefined,undefined,undefined,undefined,false,
      {suppressExecution:true,killerName:'Mestre',eventId:'manual-'+crypto.randomUUID()});
  };
  const missing=token.maxHp-token.hp;
  return <section className="token-vitals" aria-label="Ajustes individuais">
    <div className="token-vitals-heading"><strong>{token.name}</strong><span>Somente este token</span></div>
    <div className="token-life"><strong><Heart size={16}/>{token.hp} / {token.maxHp} PV</strong>
      <progress value={token.hp} max={token.maxHp||1} aria-label="Vida atual"/>
      <span>{missing>0?missing+' PV em falta':'Vida completa'}</span>
    </div>
    <div className="token-adjust">
      <label>Quantidade<input aria-label="Quantidade de PV" className="rpg-input" type="number" min="1" value={amount}
        onChange={e=>change(e.target.value)} onFocus={e=>e.target.select()}/></label>
      <button type="button" disabled={!valid||token.hp<=0} onClick={()=>delta(false)}><Swords size={14}/>Dano</button>
      <button type="button" disabled={!valid||missing<=0} onClick={()=>delta(true)}><HeartPulse size={15}/>Cura</button>
    </div>
    <div className="token-adjust">
      <div className="token-limit">PV máx.<CreatureStatInput scope={scope} stat="maxHp" value={token.maxHp} className="rpg-input"/></div>
      <div className="token-limit"><span><Shield size={12}/> CA</span><CreatureStatInput scope={scope} stat="defense" value={token.defense} className="rpg-input"/></div>
      {token.defense!==baseDefense&&<button type="button" title={'Restaurar CA da ficha ('+baseDefense+')'}
        aria-label="Restaurar CA da ficha" onClick={()=>{
          const plan=creatureStatPlan(campaign,scope,'defense',baseDefense);
          if(plan)updateCampaign(c=>editCreatureStat(c,scope,'defense',baseDefense,plan.stamp));
        }}><Undo2 size={14}/></button>}
    </div>
    {!isConnected&&<p role="alert">Aguarde a reconexão antes de ajustar os PV.</p>}
  </section>;
}

export function NpcManaField({value,label,onCommit}:{value:number;label:string;onCommit:(n:number)=>void}){
  const [draft,setDraft]=useState(String(value));
  return <input aria-label={label} type="number" min={0} value={draft}
    className="rpg-input w-full min-w-0 text-center" onChange={e=>setDraft(e.target.value)}
    onKeyDown={e=>{
      if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setDraft(String(value))}
    }}
    onBlur={()=>{
      const n=Number(draft);
      setDraft(String(value));
      if(draft.trim()&&Number.isSafeInteger(n)&&n>=0&&n!==value)onCommit(n);
    }}/>;
}
