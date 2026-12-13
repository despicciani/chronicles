import {useLayoutEffect,useRef,useState} from 'react';
import {Minus,Plus,Scale,Users} from 'lucide-react';
import type {ActiveLootChest,CampaignState,ItemDef} from '../shared/types';
import {evenShares,type LootClaim,type LootShare} from '../shared/lootClaims';
import {weaponAccess,inventoryCategory} from '../shared/weaponRules';
import {GearOffer} from './GearOffer';
import {TokenPortrait} from './TokenPortrait';
import './lootDivision.css';

type Props={chest:ActiveLootChest;entry:ActiveLootChest['items'][number];item:ItemDef;campaign:CampaignState;claim:(request:LootClaim)=>void};
export function LootDivision({chest,entry,item,campaign,claim}:Props){
  const [open,setOpen]=useState(false);
  const [lines,setLines]=useState<LootShare[]>([]);
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    if(!open)return;
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[open]);
  const heroes=campaign.characters;
  const selected=lines.reduce((sum,s)=>sum+s.quantity,0);
  const left=entry.quantity-selected;
  const stale=lines.some(s=>!heroes.some(h=>h.id===s.heroId));
  const edit=(heroId:string,quantity:number)=>{
    if(!Number.isSafeInteger(quantity)||quantity<0||quantity>entry.quantity)return;
    const others=lines.filter(s=>s.heroId!==heroId);
    setLines(quantity?[...others,{heroId,quantity}]:others);
  };
  const send=()=>{
    if(stale||left<0||!selected)return;
    claim({kind:'assign',chestId:chest.id,itemId:entry.id,definitionId:item.id,expected:entry.quantity,shares:lines});
    setOpen(false);
  };
  return <>
    <button className="loot-assign" type="button" disabled={!heroes.length} aria-label={'Distribuir '+item.name} aria-haspopup="dialog"
      onClick={()=>{setLines([]);setOpen(true)}}><Users size={14}/>Distribuir</button>
    {open&&<dialog className="loot-division" ref={dialog} aria-label="Distribuir saque" data-modal-overlay="true"
      onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();setOpen(false)}}>
      <header><small>{chest.title} · Distribuição</small><h2>{entry.quantity}× {item.name}</h2></header>
      <nav>
        <button type="button" onClick={()=>setLines(evenShares(heroes.map(h=>h.id),entry.quantity))}><Scale size={15}/>Dividir igualmente</button>
        <button type="button" onClick={()=>setLines([])}>Limpar</button>
      </nav>
      <div className="loot-people">
        {heroes.map(h=>{
          const n=lines.find(s=>s.heroId===h.id)?.quantity||0;
          const count=h.inventory.reduce((sum,i)=>sum+(i.itemId===item.id?i.quantity:0),0);
          const untrained=inventoryCategory(item)==='Arma'&&weaponAccess(h,item.id,campaign.compendium).untrained;
          return <div key={h.id} data-picked={!!n}>
            <div className="loot-member"><TokenPortrait name={h.name} imageUrl={h.portraitUrl} playerColor={h.playerColor||h.tokenColor}
              frameStyle={h.tokenFrameStyle} iconHint={campaign.compendium.classes.find(k=>k.id===h.classId)?.name} sizePx={36}/>
              <div><strong>{h.name}</strong><small>{h.playerName&&h.playerName+' · '}{count} na mochila{n?' → '+(count+n):''}</small>
              {untrained&&<small className="loot-risk">Sem proficiência</small>}
            </div></div>
            <GearOffer campaign={campaign} hero={h} item={item} compact/>
            <div className="loot-quantity">
              <button type="button" aria-label={'Diminuir para '+h.name} disabled={!n} onClick={()=>edit(h.id,n-1)}><Minus size={14}/></button>
              <input aria-label={'Quantidade para '+h.name} value={n||''} placeholder="0" inputMode="numeric" onChange={e=>{if(/^\d*$/.test(e.target.value))edit(h.id,Number(e.target.value))}}/>
              <button type="button" aria-label={'Aumentar para '+h.name} disabled={left<=0} onClick={()=>edit(h.id,n+1)}><Plus size={14}/></button>
            </div>
            <button type="button" disabled={left<=0} onClick={()=>edit(h.id,n+left)}>{selected?'Restante':'Tudo'}</button>
          </div>;
        })}
      </div>
      <div className="loot-balance" role="status" data-error={stale||left<0}>{stale?'Uma ficha saiu da mesa. Limpe a divisão para continuar.':left<0?'Retire '+(-left)+' da seleção para caber no lote.':
        selected+' de '+entry.quantity+' para entrega · '+left+' no baú'}</div>
      <footer>
        <button type="button" onClick={()=>setOpen(false)}>Cancelar</button>
        <button type="button" className="rpg-btn-primary" disabled={!selected||left<0||stale} onClick={send}>Confirmar entrega</button>
      </footer>
    </dialog>}
  </>;
}
