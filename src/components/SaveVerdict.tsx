import {Crown,ChevronDown,Heart,Shield,ShieldCheck,ShieldX} from 'lucide-react';
import type {CampaignState,TacticalSavePrompt,TacticalSaveTargetEntry} from '../shared/types';
import {duelImpact} from '../shared/duelImpact';
import {concealHealth} from '../shared/combatOutcome';
import './saveVerdict.css';

type Prompt=TacticalSavePrompt;
type Target=TacticalSaveTargetEntry;
export function saveReceipt(prompt:Prompt,t:Target,c:CampaignState,gm:boolean,expanded:boolean,toggle:()=>void){
  const token=c.maps.find(m=>m.id===(prompt.mapId||c.activeMapId))?.tokens.find(x=>x.id===t.tokenId);
  const concealed=concealHealth(token,c,gm);
  const damaging=(prompt.kind==='trap'||prompt.kind==='aoe')&&!!(prompt.rolledRawDamage||t.damageToApply);
  const result=damaging&&t.applied&&!concealed?duelImpact({
    id:prompt.id,defenderTokenId:t.tokenId,damageType:prompt.damageType,damageTotal:t.damageToApply
  },c.combatLog,false):undefined;
  const impact=result?.hp===undefined?undefined:{
    ...result,steps:result.steps.map(s=>s.kind==='roll'?{...s,label:'Após salvaguarda'}:s)
  };
  return {impact,concealed,damaging,expanded,toggle};
}
export type SaveReceipt=ReturnType<typeof saveReceipt>;

export function SaveOverview({prompt:p}:{prompt:Prompt}){
  const count=p.targets.filter(t=>t.applied).length;
  const damage=p.rolledRawDamage||0;
  return <div className="save-overview">
    <div className="roll-threshold"><span>CD</span><strong>{p.dc}</strong></div>
    <div><strong>{p.saveLabel}</strong>
      {p.targets.length>1&&<small role="status">{count} de {p.targets.length} concluídos</small>}
    </div>
    {damage>0&&<div className="save-base"><strong>{damage} · {p.damageType||'Dano'}</strong>
      <small>{p.halfOnSuccess?'Metade se passar':'Sem dano se passar'}</small>
    </div>}
    {p.targets.length>1&&<div className="save-progress" aria-hidden>
      {p.targets.map(t=><i key={t.tokenId} data-verdict={t.applied?t.status:'pending'}/>)}
    </div>}
  </div>;
}

export function SaveVerdict({target:t,prompt,receipt:r}:{target:Target;prompt:Prompt;receipt:SaveReceipt}){
  const pass=t.status==='passed';
  const Icon=t.legendarySuccess?Crown:pass?ShieldCheck:ShieldX;
  const verdict=t.legendarySuccess?'Sucesso lendário':pass?'Passou':'Falhou';
  const hp=r.impact?.hp;
  const ward=r.impact?.ward;
  const status=!t.applied?'Em decisão':
    prompt.kind==='concentration'?(pass?'Manteve o foco':'Perdeu o foco'):
    prompt.kind==='condition-save'?(pass?'Livrou-se':'Condição mantida'):
    r.concealed||!r.damaging?'Concluído':
    hp===undefined?(t.damageToApply?'Base '+t.damageToApply:'Sem dano'):
    r.impact?.immune?'Imune':hp===0?(ward?'Absorvido':'Sem perda de PV'):undefined;
  const content=<><strong><Icon size={14}/>{verdict}{r.impact&&<ChevronDown size={12}/>}</strong>
    <span>{status}
      {!t.applied&&!r.concealed&&r.damaging&&' · Base '+t.damageToApply}
      {!!hp&&<b><Heart size={11}/>{hp<0?'−':'+'}{Math.abs(hp)} PV</b>}
      {!!ward&&<b><Shield size={11}/>−{ward} temp.</b>}
    </span></>;
  return r.impact?<button type="button" data-pass={pass} aria-expanded={r.expanded} className="save-verdict"
    aria-label={verdict+' · '+(status||hp+' PV')+' · '+(r.expanded?'Recolher cálculo':'Ver cálculo do dano')}
    title={r.expanded?'Recolher cálculo':'Ver cálculo do dano'} onClick={r.toggle}>{content}</button>:
    <div data-pass={pass} className="save-verdict">{content}</div>;
}
