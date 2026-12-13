import {useMemo} from 'react';
import {Eye,EyeOff,Moon,Castle,Sun,BrickWall} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import type {TacticalMap,MapToken} from '../../shared/types';
import {hidePreview,hidingPlace} from '../../shared/stealth';
import {getCombatantActionsRemaining,getCombatantBonusActionsRemaining} from '../../shared/rulesEngine';
import {TokenPortrait} from '../TokenPortrait';
import './stealth-watch.css';

export function StealthWatch({map,token,reveal}:{map:TacticalMap;token:MapToken;reveal:()=>void}){
  const {campaign:c,role,performCombatManeuver}=useCampaignFields('campaign','role','performCombatManeuver');
  const {cb,cost}=useMemo(()=>hidePreview(c,map,token),[c,map,token]);
  const place=useMemo(()=>hidingPlace(c,map,token),[c,map,token]);
  const active=token.stealthTotal!=null;
  if(!active&&(!cb||!c.combat.active))return null;
  const {cover,shadow,observers,reason}=place;
  const wait=role!=='gm'&&cb!==c.combat.combatants[c.combat.currentTurnIndex];
  const used=cb&&(cost==='Bônus'?getCombatantBonusActionsRemaining(cb):getCombatantActionsRemaining(cb))<1;
  const hint=wait?'Aguarde seu turno.':used?'Ação já usada.':reason;
  const Terrain=cover?Castle:shadow?Moon:Sun;
  return <section className="v-stealth">
    <header>
      <svg viewBox="0 0 54 54" width="48" height="48" aria-hidden>
        <circle cx="27" cy="27" r="21" fill="#09171e" stroke="#766249"/>
        <circle cx="27" cy="27" r="24" fill="none" stroke="#bf995c" strokeDasharray="1 5.28"/>
        <path d="M7 27Q27 4 47 27Q27 50 7 27Z" fill="#153138" stroke="currentColor"/>
        <g><circle cx="27" cy="27" r="8" fill="#71bdb2"/><path d="M27 19Q21 27 27 35Q33 27 27 19" fill="#061019"/><circle cx="30" cy="24" r="2" fill="white"/></g>
        <path d="M27 0L30 6L27 12L24 6ZM27 42L30 48L27 54L24 48Z" fill="currentColor"/>
      </svg>
      <div><strong>Furtividade</strong><small><Terrain size={13}/>{cover?'Cobertura':shadow?'Na sombra':'Sem cobertura'}{cover&&shadow?' · Sombra':''}</small></div>
      {active&&<b key={token.stealthTotal}>{token.stealthTotal}</b>}
    </header>
    {role==='gm'&&observers.length>0&&<div className="vw-list">
      {observers.map(({other,pp,adjacent,blocked,detected},i)=>{
        const Icon=blocked?BrickWall:active&&!detected?EyeOff:Eye;
        return <div key={other.id} style={{animationDelay:Math.min(i,6)*45+'ms'}}>
          <TokenPortrait name={other.name} imageUrl={other.imageUrl} playerColor={other.color} sizePx={28}/>
          <div><strong title={other.name}>{other.name}</strong><small>PP {pp}{adjacent?' · Perto':''}</small></div>
          <span data-alert={!blocked&&(active?detected:adjacent)}><Icon size={14}/>{blocked?'Parede':!active?'À vista':detected?'Percebeu':'Não viu'}</span>
        </div>;
      })}
    </div>}
    <p>{active?'Vantagem contra quem tiver Percepção Passiva abaixo de '+token.stealthTotal+'.':hint||'Supere a Percepção Passiva dos inimigos.'}</p>
    <button type="button" disabled={!active&&!!hint} onClick={active?reveal:()=>performCombatManeuver('hide',token.id)}>
      {active?<><Eye size={15}/> Revelar</>:<><EyeOff size={15}/> Esconder-se · {cost}</>}
    </button>
  </section>;
}
