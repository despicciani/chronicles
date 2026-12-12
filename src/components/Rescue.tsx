import {Feather,HeartPulse,Skull,Footprints} from 'lucide-react';
import {needsAid,medicineChance,medicineBonus,rescueStatus,type RescuePlan} from '../shared/rescue';
import {formatSigned} from '../shared/rulesEngine';
import type {CampaignState,Character} from '../shared/types';
import {TokenPortrait} from './TokenPortrait';
import {LocateAlly} from './stage/RescueCamera';
import './rescue.css';

type Props={campaign:CampaignState;hero:Character;assist:(helperId:string,targetId:string)=>void};
export function RescueButton({campaign,hero,ally,assist,compact=false}:Props&{ally:Character;compact?:boolean}){
  if(!needsAid(ally)||ally.id===hero.id)return null;
  const state=rescueStatus(campaign,hero,ally,'player');
  const chance=state.allowed?medicineChance(medicineBonus(campaign,hero)):undefined;
  const description=state.allowed?'Medicina CD 10 · '+chance+'% · '+(state.inCombat?'1 ação':'Fora de combate'):state.reason;
  const failures=ally.deathSaves?.failures||0;
  return <button type="button" className="aid-option" disabled={!state.allowed} title={description}
    data-compact={compact} onClick={()=>assist(hero.id,ally.id)}>
    {compact?<HeartPulse/>:<TokenPortrait sizePx={34} name={ally.name} frameStyle={ally.tokenFrameStyle||'gold'}
      imageUrl={ally.portraitUrl} playerColor={ally.playerColor||ally.tokenColor}/>}
    <span>{compact?'Socorrer':ally.name}
      <small>{description}</small>
    </span>
    {!compact&&<span className="aid-danger" data-urgent={failures===2} aria-label={failures+' falhas'}>
      <Skull/>{failures}/3</span>}
  </button>;
}

export function RescueDock(props:Props){
  const targets=props.campaign.characters.filter(h=>h.id!==props.hero.id&&needsAid(h))
    .sort((a,b)=>(b.deathSaves?.failures||0)-(a.deathSaves?.failures||0));
  if(!targets.length)return null;
  return <aside className="aid-dock" aria-label="Socorro">
    <header><HeartPulse/>Socorro</header>
    <div>{targets.map(ally=><div className="aid-row" key={ally.id}>
      <RescueButton ally={ally} {...props}/>
      <LocateAlly id={ally.id} name={ally.name}/>
    </div>)}</div>
  </aside>;
}

export function RescuePreview({plan}:{plan:RescuePlan}){
  return <section className="aid-preview" aria-label="Prévia de socorro">
    <div><span>Medicina {formatSigned(plan.bonus)}</span><strong>{plan.chance}% de sucesso</strong></div>
    <div><Footprints/>{plan.distance===0?'Mesma casa':'1 casa'} · {plan.inCombat?'1 ação ao rolar':'Fora de combate'}
      <span><Skull/>{plan.failures}/3 falhas</span></div>
    <div><HeartPulse/><b>Sucesso</b>Recupera 1 PV</div>
    <div><Feather/><b>Falha</b>Vantagem no próximo teste de morte</div>
  </section>;
}
