import {useEffect,useRef} from 'react';
import {ArrowRight,Scale} from 'lucide-react';
import type {CampaignState,Character} from '../shared/types';
import {compareEquipment} from '../shared/equipmentChange';
import './gearComparison.css';

export function GearToggle({open,toggle}:{open:boolean;toggle:()=>void}){
  return <button className="gear-toggle" type="button" aria-expanded={open} onClick={toggle}>
    <Scale size={14} aria-hidden="true"/>{open?'Ocultar comparação':'Comparar'}
  </button>;
}

export function GearComparison({hero,campaign,id,close,equip}:{hero:Character;campaign:CampaignState;id:string;close:()=>void;equip?:()=>void}){
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{panel.current?.scrollIntoView({block:'nearest'});},[]);
  const view=compareEquipment(hero,campaign,id);
  if(!view)return null;
  const {current,future,changes,dice,tests,linked}=view;
  const side=(label:string,w:typeof current)=><div>
    <small>{label}</small>
    <strong>{w?.name||'Espaço livre'}</strong>
    {w?.attack&&<>
      {w.damage&&<div className="gear-damage">{w.damage}</div>}
      <div>Acerto {w.attack}</div>
      {w.critical&&<div>Crítico {w.critical}</div>}
      <div>{w.range}</div>
      {w.untrained&&<b data-gain="false">Desvantagem por falta de proficiência</b>}
    </>}
    {w?.power&&<div>Na mochila · {w.power}</div>}
    {w?.charges&&<div className="gear-charges">{w.charges} · {w.recharge}</div>}
  </div>;
  return <section ref={panel} className="gear-comparison" aria-label="Prévia de equipamento">
    <header>{side('Agora',current)}<ArrowRight size={17} aria-hidden="true"/>{side(future?'Ao equipar':'Ao guardar',future)}</header>
    {changes.map(({label,from,to})=><div className="gear-delta" key={label}><span>{label}</span>{from} → {to}
      <b data-gain={to>from}>{to>from?'+':''}{to-from}</b></div>)}
    {dice.map(d=><div className="gear-delta" key={d.label}><span>{d.label}</span>{d.from} → {d.to}</div>)}
    {linked.map(({name,enabled},i)=><div key={i} className="gear-delta"><span>{name}</span><b data-gain={enabled}>{enabled?'Ataque liberado':'Ataque indisponível'}</b></div>)}
    {tests.length>0&&<details><summary>Testes afetados ({tests.length})</summary>
      {tests.map((t,i)=><div key={i} className="gear-delta"><span>{t.label}</span>{t.from} → {t.to}</div>)}
    </details>}
    {!changes.length&&!tests.length&&!dice.length&&!linked.length&&<div>Sem alteração nos atributos e bônus da ficha.</div>}
    <footer>
      <button type="button" onClick={close}>Fechar comparação</button>
      {equip&&<button type="button" className="rpg-btn-primary" onClick={equip}>{future?'Equipar '+future.name:'Guardar '+current?.name}</button>}
    </footer>
  </section>;
}
