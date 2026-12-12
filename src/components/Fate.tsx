import {Dices,HeartPulse,Skull,Feather} from 'lucide-react';
import {deathSaveCheck,fateLabels,resolveFate,type FateMarks,type FateResult} from '../shared/deathSaveCheck';
import type {Character,CampaignState,PendingManualRoll} from '../shared/types';
import './fate.css';

function Stones({successes,failures}:FateMarks){
  return <div className="fate-track" aria-label={successes+' sucessos e '+failures+' falhas'}>
    <span><HeartPulse/>Sucessos{[1,2,3].map(n=><i key={n} data-set={n<=successes}/>)}</span>
    <span><Skull/>Falhas{[1,2,3].map(n=><i key={n} data-set={n<=failures}/>)}</span>
  </div>;
}

export function FatePreview({check}:{check:NonNullable<PendingManualRoll['deathCheck']>}){
  const faces=[[1,'1'],[2,'2–9'],[10,'10–19'],[20,'20']] as const;
  return <section className="fate-preview" aria-label="Consequências do teste">
    <Stones {...check}/>
    <div className="fate-faces">{faces.map(([face,label])=>{
      const {outcome}=resolveFate(check,face,check.stabilize);
      const text=outcome==='dead'?'Morte':outcome==='revived'?'Volta com 1 PV':outcome==='stable'?'Estabiliza':fateLabels[outcome];
      return <span key={face} data-good={face>=10}><b>{label}</b>{text}</span>;
    })}</div>
  </section>;
}

export function FateVerdict({result}:{result:FateResult}){
  return <div className="fate-verdict" data-good={['revived','stable','success'].includes(result.outcome)}>
    <span>{fateLabels[result.outcome]}</span>
    {result.outcome!=='revived'&&<Stones {...result}/>}
  </div>;
}

type ButtonProps={hero:Character;campaign:CampaignState;gm?:boolean;roll:(id:string)=>void};
export function FateButton({hero,campaign,gm,roll}:ButtonProps){
  const {blocked}=deathSaveCheck(campaign,hero,gm);
  return <button className="fate-button" type="button" disabled={!!blocked} onClick={()=>roll(hero.id)}
    title={blocked||'Teste contra a morte · CD 10'}>
    <Dices/>{blocked||(hero.deathSaves?.assistedBy?'Rolar 2d20':'Rolar d20')}
  </button>;
}

export function FateDock(props:ButtonProps){
  const {hero,campaign}=props;
  const state=deathSaveCheck(campaign,hero);
  const aid=hero.deathSaves?.assistedBy;
  const Status=state.stable?HeartPulse:state.dead?Skull:Feather;
  const title=state.stable?'Estabilizado':state.dead?'Morto em combate':'Teste contra a morte';
  const hint=state.stable?'Aguarde cura ou descanso.':state.dead?'É preciso ressuscitar o herói.':
    state.failures>=2?'Outra falha é fatal.':state.successes===2?
    (campaign.settings.stabilizeOnThirdSave?'Mais um sucesso estabiliza.':'Mais um sucesso devolve 1 PV.'):
    '10 ou mais para passar.';
  return <aside className="fate-dock" aria-label={title} data-state={state.stable?'stable':state.dead?'dead':'pending'}>
    <Status/>
    <div><strong>{title}</strong><small>{hint}</small>
      {aid&&!state.stable&&!state.dead&&<small>Vantagem · Ajuda de {aid}</small>}</div>
    <Stones {...state}/>
    {!state.dead&&!state.stable&&<FateButton {...props}/>}
  </aside>;
}
