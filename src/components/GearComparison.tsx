import {useEffect,useRef} from 'react';
import {ArrowRight,Scale,ChevronLeft,ChevronRight,Shield,Heart,Droplet,Footprints,Swords,Eye,Dices,Flame,TriangleAlert,Check,LockKeyhole,Backpack} from 'lucide-react';
import {renderSubtypeIcon} from './EquipmentPaperdoll';
import {EQUIP_SLOT_LABELS,resolveItemEquipSlot} from '../shared/rulesEngine';
import type {CampaignState,Character,ItemDef,InventoryEntry} from '../shared/types';
import {compareEquipment} from '../shared/equipmentChange';
import './gearComparison.css';

export function GearToggle({open,toggle}:{open:boolean;toggle:()=>void}){
  return <button className="gear-toggle" type="button" aria-expanded={open} onClick={toggle}>
    <Scale size={14} aria-hidden="true"/>{open?'Ocultar comparação':'Comparar'}
  </button>;
}

type Browse={
  entries:{inv:InventoryEntry;item:ItemDef}[];
  select:(id:string)=>void;
};
const symbols:Record<string,typeof Shield>={Defesa:Shield,'PV máximos':Heart,'PM máximos':Droplet,
  Deslocamento:Footprints,'Percepção passiva':Eye,'Bônus de dano':Flame,'Bônus de acerto':Swords};

export function GearComparison({hero,campaign,id,close,equip,browse}:{browse?:Browse;hero:Character;campaign:CampaignState;id:string;close:()=>void;equip?:()=>void}){
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{panel.current?.scrollIntoView({block:'nearest'});},[id]);
  const view=compareEquipment(hero,campaign,id);
  if(!view)return null;
  const {slot,current,future,changes,dice,tests,linked}=view;
  const options=browse?.entries.filter(({inv,item})=>item.type!=='Consumível'&&item.type!=='Carta'&&
    (inv.equippedSlot||resolveItemEquipSlot(item))===slot)||[];
  const index=options.findIndex(({inv})=>inv.id===id);
  const step=(n:number)=>browse?.select(options[(index+n+options.length)%options.length].inv.id);

  const side=(label:string,w:typeof current)=><div>
    <i className="anvil-mark" aria-hidden="true">{w?renderSubtypeIcon(slot,w.item,true):<Backpack size={19}/>}</i>
    <small>{label}</small>
    <strong>{w?.name||'Espaço livre'}</strong>
    {w?.attack&&<>
      {w.damage&&<div className="gear-damage">{w.damage}</div>}
      <div>Acerto {w.attack}</div>
      {w.critical&&<div>Crítico {w.critical}</div>}
      <div>{w.range}</div>
      {w.untrained&&<b className="anvil-warn" data-gain="false"><TriangleAlert size={14}/>Desvantagem por falta de proficiência</b>}
    </>}
    {w?.power&&<div>Na mochila · {w.power}</div>}
    {w?.charges&&<div className="gear-charges">{w.charges} · {w.recharge}</div>}
  </div>;
  return <section ref={panel} className="gear-comparison" aria-label="Prévia de equipamento">
    {browse&&<nav className="anvil" aria-label="Peças do mesmo espaço">
      <div><Scale size={17}/>{EQUIP_SLOT_LABELS[slot]}</div>
      {options.length>1&&<>
        <button type="button" aria-label="Peça anterior" onClick={()=>step(-1)}><ChevronLeft size={18}/></button>
        <select aria-label="Peça para comparar" value={id} onChange={e=>browse.select(e.target.value)}>
          {options.map(({inv,item},i)=><option key={inv.id} value={inv.id}>{i+1}. {inv.equipped?'Guardar ':''}{item.name}</option>)}
        </select>
        <button type="button" aria-label="Próxima peça" onClick={()=>step(1)}><ChevronRight size={18}/></button>
      </>}
    </nav>}
    <header key={id} aria-live="polite" aria-atomic="true">{side('Agora',current)}<ArrowRight size={17} aria-hidden="true"/>{side(future?'Ao equipar':'Ao guardar',future)}</header>
    {changes.map(({label,from,to})=>{const Icon=symbols[label]||Dices;
      return <div className="gear-delta" key={label}><span><Icon size={14}/>{label}</span>{from} → {to}
      <b data-gain={to>from}>{to>from?'+':''}{to-from}</b></div>})}
    {dice.map(d=><div className="gear-delta" key={d.label}><span>{d.label}</span>{d.from} → {d.to}</div>)}
    {linked.map(({name,enabled},i)=><div key={i} className="gear-delta"><span>{enabled?<Check size={14}/>:<LockKeyhole size={14}/>}{name}</span><b data-gain={enabled}>{enabled?'Ataque liberado':'Ataque indisponível'}</b></div>)}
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
