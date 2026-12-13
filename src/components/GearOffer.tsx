import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Scale} from 'lucide-react';
import {tryOn} from '../shared/equipmentChange';
import {EQUIP_SLOT_LABELS,resolveItemEquipSlot} from '../shared/rulesEngine';
import type {CampaignState,Character,ItemDef} from '../shared/types';
import {GearComparison} from './GearComparison';
import './gearOffer.css';

type Props={item:ItemDef;campaign:CampaignState;hero?:Character;gm?:boolean;compact?:boolean;charges?:number};
export function GearOffer({item,campaign,hero,gm,compact,charges}:Props){
  const [open,setOpen]=useState(false);
  const [selected,select]=useState('');
  const actor=gm?campaign.characters.find(c=>c.id===selected)||campaign.characters[0]:hero;
  const slot=resolveItemEquipSlot(item);
  if(!actor||!slot||item.type==='Carta'||item.type==='Consumível')return null;
  const sample=open?tryOn(actor,item,charges):undefined;
  return <>
    <button type="button" className="gear-toggle" title={'Comparar '+item.name} aria-label={'Comparar '+item.name}
      aria-haspopup="dialog" onClick={e=>{e.stopPropagation();setOpen(true)}}>
      <Scale size={15} aria-hidden="true"/>{!compact&&'Comparar'}
    </button>
    {sample&&createPortal(<OfferDialog close={()=>setOpen(false)}>
      <div className="gear-offer-title">
        <Scale size={21}/><div><small>{EQUIP_SLOT_LABELS[slot]} · Comparar com</small>
          {gm?<select aria-label="Herói para comparar" value={actor.id} onChange={e=>select(e.target.value)}>
            {campaign.characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>:<h2>{actor.name}</h2>}
        </div>
      </div>
      <p>Prévia privada de uma unidade. Comparar não reserva nem equipa o item.</p>
      <GearComparison {...sample} campaign={campaign} close={()=>setOpen(false)}/>
    </OfferDialog>,document.body)}
  </>;
}

function OfferDialog({children,close}:{children:React.ReactNode;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=ref.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} aria-label="Comparar antes de pegar" className="gear-offer" data-modal-overlay="true"
    onCancel={e=>{e.preventDefault();close()}} onKeyDown={e=>e.stopPropagation()}
    onMouseDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
    onWheel={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
    {children}
  </dialog>;
}
