import { Castle, Church, Crown, Flame, Shield, Skull, Swords, Trees, Waves, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from 'react';
import type { Character, CombatLogEntry, TacticalMap } from '../shared/types';
import { TokenPortrait } from './TokenPortrait';
import './heraldry.css';

export function roundNumeral(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return String(n);
  const digits = ['','I','II','III','IV','V','VI','VII','VIII','IX'];
  return 'M'.repeat(Math.floor(n/1000)) + digits[Math.floor(n/100)%10].replace(/[IVX]/g,c=>({I:'C',V:'D',X:'M'})[c]!) +
    digits[Math.floor(n/10)%10].replace(/[IVX]/g,c=>({I:'X',V:'L',X:'C'})[c]!) + digits[n%10];
}
export function RoundCloth({round}: {round:number}) {
  const last = useRef(round);
  const [announced, setAnnounced] = useState<number>();
  useEffect(() => {
    setAnnounced(round > last.current ? round : undefined);
    last.current = round;
  },[round]);
  return announced === round ? <span key={round} className="round-cloth" aria-hidden="true">Rodada {roundNumeral(round)}</span> : null;
}
export function BossArms({phase,color}: {phase:number;color:string}) {
  const Crest = phase === 1 ? Crown : phase === 2 ? Flame : Skull;
  return <span className="boss-arms" title={'Chefe · Fase '+phase} aria-label={'Chefe · Fase '+phase}
    style={{'--livery':color} as CSSProperties}><Crest size={14}/><small>{roundNumeral(phase)}</small></span>;
}
export function EconomySeal({kind,count}: {kind:'action'|'bonus'|'reaction';count:number}) {
  const [Icon,label] = ({action:[Swords,'Ação'],bonus:[Zap,'Bônus'],reaction:[Shield,'Reação']} as const)[kind];
  const description = label + (count ? ' disponível · '+count : ' esgotada');
  return <span className="economy-seal" data-kind={kind} data-empty={!count} title={description} aria-label={description}>
    <i aria-hidden="true"><Icon/><Icon/></i><b>{label}</b> {count}</span>;
}
type RecoveryProps = {hero: Character; log?: CombatLogEntry[]};
function useRecovery({hero,log}: RecoveryProps) {
  const event = log?.slice().reverse().find(e => e.recovery?.characterId === hero.id);
  const priorEvent = useRef(event?.id);
  const last = useRef({id:hero.id,hp:hero.hp});
  const [rising,setRising] = useState(false);
  useEffect(() => {
    const recovered = last.current.id === hero.id && last.current.hp <= 0 && hero.hp > 0;
    const changed = last.current.id !== hero.id || hero.hp <= 0;
    last.current = {id:hero.id,hp:hero.hp};
    if (changed) priorEvent.current = event?.id;
    if (recovered) setRising(true);
    else if (changed) setRising(false);
  },[hero.id,hero.hp,event?.id]);
  useEffect(() => {
    if (!rising) return;
    const timer = window.setTimeout(()=>setRising(false),3200);
    return ()=>clearTimeout(timer);
  },[rising]);
  if (!rising || hero.hp <= 0 || last.current.id !== hero.id) return;
  return event?.id !== priorEvent.current && event?.recovery?.healerName ? 'Socorro de '+event.recovery.healerName : 'De volta à luta';
}
export function RecoveryRibbon(props: RecoveryProps) {
  const text = useRecovery(props);
  return text ? <span role="status" className="recovery-ribbon">{text}</span> : null;
}
export function HeroMedal({hero,maxHp,log,...portrait}: RecoveryProps & {maxHp:number} & ComponentProps<typeof TokenPortrait>) {
  const recovery = useRecovery({hero,log});
  const down = hero.hp <= 0, critical = !down && hero.hp < maxHp/4;
  const saves = hero.deathSaves;
  return <span className="hero-medal" data-down={down} data-rising={!!recovery}>
    <TokenPortrait {...portrait}/>
    {(down || hero.hp < maxHp/2) && <svg className="rim-wound" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M8 14l4 1-2 4 4-2M51 8l-2 4 4-1"/>
      {(down || critical) && <path d="M38 1l-4 6 3 4-5 7 1-10-3-2 4-5M58 44l-5-1 2 5-4 2"/>}
    </svg>}
    {down && <span className="fate-stones" title={'Testes contra a morte · '+(saves?.successes||0)+' sucessos · '+(saves?.failures||0)+' falhas'}
      aria-label={(saves?.successes||0)+' sucessos e '+(saves?.failures||0)+' falhas contra a morte'}>
      {[0,1,2].map(i=><i key={i}><b data-lit={i<(saves?.successes||0)}/><b data-lit={i<(saves?.failures||0)}/></i>)}
    </span>}
    {recovery && <span role="status" className="recovery-ribbon">{recovery}</span>}
  </span>;
}
export const placeEmblems = {branches:{Icon:Trees,label:'Galhos retorcidos'},arches:{Icon:Church,label:'Arcos de catedral'},
  battlements:{Icon:Castle,label:'Ameias'},waves:{Icon:Waves,label:'Ondas'}} as const;
export function PlaceBanner({name,map,onClose}: {name:string;map?:TacticalMap;onClose:()=>void}) {
  const theme = map?.themePreset;
  const emblem = map?.arrivalEmblem || (theme==='forest'||theme==='swamp' ? 'branches' : theme==='ocean'||theme==='glacier' ? 'waves' :
    theme==='crypt'||theme==='sanctuary'||theme==='abyss' ? 'arches':'battlements');
  const {Icon} = placeEmblems[emblem] || placeEmblems.battlements;
  return <button type="button" className="place-banner" data-emblem={emblem} onClick={onClose} title="Fechar anúncio de chegada">
    <span className="place-seal"><Icon aria-hidden="true"/></span><span role="status">{name}</span></button>;
}
