import {useState} from 'react';
import {Crown,ArrowRight,Heart,Shield,ShieldCheck,Hourglass} from 'lucide-react';
import {legendaryPreview} from '../shared/tacticalSaves';
import type {TacticalSavePrompt} from '../shared/types';
import {useCampaignFields} from '../context/campaign/useCampaign';
import './legendaryChoice.css';

type Props={prompt:TacticalSavePrompt;tokenId:string;reveal:(node:HTMLDivElement|null)=>void};
export function LegendaryChoice({prompt,tokenId,reveal}:Props){
  const {campaign,useBossLegendaryResistance}=useCampaignFields('campaign','useBossLegendaryResistance');
  const [stamp,review]=useState<string>();
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const plan=legendaryPreview(campaign,prompt,tokenId);
  if(!plan)return null;
  const {rem,hp,hpAfter,temp,tempAfter,removed,priorTimers}=plan;
  const changed=stamp!==plan.stamp;
  const condition=(id:string)=>campaign.compendium.conditions.find(d=>d.id===id)?.name||id;
  const open=()=>{review(plan.stamp);setFailed(false)};
  const confirm=async()=>{
    if(busy||!stamp||changed)return;
    setBusy(true);
    const ok=await useBossLegendaryResistance(tokenId,stamp);
    setBusy(false);
    if(ok)review(undefined);
    else setFailed(true);
  };
  return <div className="legend-choice">
    <button type="button" className="legend-open" aria-expanded={!!stamp} disabled={busy}
      onClick={()=>stamp?review(undefined):open()}>
      <Crown size={16}/> Resistência Lendária
      <span>{rem} {rem===1?'carga':'cargas'}</span>
    </button>
    {stamp&&<div className="legend-preview" ref={reveal}>
      <div className="legend-balance">
        <span><ShieldCheck/> Sucesso automático</span>
        <span><Heart/>PV {hp}<ArrowRight/>{hpAfter}</span>
        {(temp>0||tempAfter>0)&&<span><Shield/>Temp. {temp}<ArrowRight/>{tempAfter}</span>}
      </div>
      {removed.map(id=><p key={id}>Remove {condition(id)}</p>)}
      {priorTimers.map(t=><p key={t.id}><Hourglass/> Restaura a duração anterior de {condition(t.conditionId||'')}</p>)}
      {changed?<p role="status">A previsão mudou. Confira os novos valores.</p>:failed&&
        <p role="alert">Não foi possível confirmar. Confira a conexão e o resultado na mesa.</p>}
      <div className="legend-actions">
        <button type="button" disabled={busy} onClick={()=>review(undefined)}>Voltar</button>
        <button type="button" disabled={busy} className="rpg-btn-primary" onClick={changed?open:confirm}>
          {busy?'Confirmando…':changed?'Atualizar prévia':rem===1?'Gastar última carga':'Gastar 1 carga'}
        </button>
      </div>
    </div>}
  </div>;
}
