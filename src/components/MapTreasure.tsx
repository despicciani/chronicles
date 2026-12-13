import React,{useState} from 'react';
import {ChevronDown,ArrowDownToLine,Coins,FlaskConical,Gem,Mail,Minus,Package,Plus,Search,Shield,Shirt,Sword,Trash2,Check} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {lootProblem} from '../shared/parcel';
import {treasureContents,treasureRange,type TreasureChoice} from '../shared/collectTreasure';
import {searchText} from '../utils/searchText';
import type {GmMapMarker,TacticalMap} from '../shared/types';
import {GearOffer} from './GearOffer';
import './map-treasure.css';

const icons={Arma:Sword,Armadura:Shirt,Escudo:Shield,'Consumível':FlaskConical,Acessório:Gem,'Item Mágico':Gem,Equipamento:Package,Carta:Mail};

export function ChestGlyph({open}:{open:boolean}){
  return <g className="chest-glyph" data-open={open} strokeLinejoin="round">
    <g className="chest-lid">
      <path d="M2 12V9Q2 5 6 5H18Q22 5 22 9V12Z" stroke="#e7be77" fill="#783e20"/>
      <path d="M6 5v7M18 5v7" stroke="#ffdb8b" strokeWidth="2"/>
      <path d="M8 8h8" stroke="#bc7541"/>
    </g>
    {open&&<g fill="#f9d572" className="chest-glint"><ellipse cx="12" cy="11" rx="9" ry="2"/>
      <path d="M10 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zm7 2 .6 1.5 1.6.6-1.6.5L17 8l-.6-1.4-1.6-.5 1.6-.6Z"/></g>}
    <path d="M2 12h20v8H2Z" fill="#6d361b" stroke="#d29f53" strokeWidth="1.4"/>
    <path d="M4 16h16" stroke="#35190f"/>
    <path d="M6 12v8m12-8v8" stroke="#dcad63" strokeWidth="2"/>
    <rect x="9" y="10" width="6" height="6" fill="#f3cb75" stroke="#532d1d" rx="1"/>
    <path d="M12 12v2.5" stroke="#452419" strokeWidth="1.5"/>
  </g>
}

function Amount({initial,max,label,apply,disabled,gm}:{initial:number;max:number;label:string;apply:(qty:number)=>void;disabled:boolean;gm:boolean}){
  const [draft,set]=useState(String(initial));
  const qty=Number(draft);
  const invalid=!draft||!Number.isSafeInteger(qty)||qty<(gm?0:1)||qty>max;
  return <div className="cache-qty">
    <button type="button" disabled={qty<=1} aria-label={'Diminuir '+label} onClick={()=>set(String(qty-1))}><Minus size={12}/></button>
    <input type="number" min={gm?0:1} max={max} value={draft} aria-label={'Quantidade de '+label} onFocus={e=>e.target.select()} onChange={e=>set(e.target.value)}/>
    <button type="button" disabled={qty>=max} aria-label={'Aumentar '+label} onClick={()=>set(String(qty+1))}><Plus size={12}/></button>
    {!gm&&max>1&&<button type="button" onClick={()=>set(String(max))}>Máx.</button>}
    <button type="button" className="cache-take" disabled={disabled||invalid||(gm&&initial===qty)} onClick={()=>apply(qty)}>
      {gm?<Check size={14}/>:<ArrowDownToLine size={14}/>}{gm?'Salvar':'Pegar'}
    </button>
  </div>
}

export function MapTreasure({map,marker,onEmpty}:{map:TacticalMap;marker:GmMapMarker;onEmpty:()=>void}){
  const {campaign,myCharacter,role,claimTreasureMarker}=useCampaignFields('campaign','myCharacter','role','claimTreasureMarker');
  const gm=role==='gm';
  const [query,search]=useState('');
  const [amount,setAmount]=useState('1');
  const [busy,setBusy]=useState(false);
  const [issue,report]=useState('');
  const [selected,choose]=useState<string|null|undefined>();
  const gold=marker.lootGold??0;
  const stock=new Map<string,number>();
  for(const row of marker.lootItems??[])stock.set(row.itemId,(stock.get(row.itemId)??0)+row.quantity);
  const rows:Array<[string|null,number]>=[...stock];
  if(gm||gold>0)rows.unshift([null,gold]);
  const items=campaign.compendium.items;
  const blocked=gm?undefined:treasureRange(campaign,map,marker,myCharacter);
  const invalid=marker.lootItems?.some(row=>lootProblem(items.find(i=>i.id===row.itemId),row.quantity));
  const submit=async(choice:TreasureChoice)=>{
    if(busy)return;
    setBusy(true);report('');
    const outcome=await claimTreasureMarker(marker.id,choice);
    setBusy(false);
    if(outcome.error){report(outcome.error);return}
    choose(undefined);
    if(outcome.empty)onEmpty();
  };
  const byName=new Map<string,number>();
  for(const i of items)byName.set(i.name,1+(byName.get(i.name)??0));
  const origin=(item:typeof items[number])=>(byName.get(item.name)??0)>1?
    ' · '+(item.id.startsWith('dnd-item-')?'D&D 5e':item.id.startsWith('item-')?'Base':item.id):'';
  const matches=query.trim()?items.filter(i=>searchText(i.name+' '+i.type).includes(searchText(query))):[];
  return <section className="cache-panel" aria-label="Conteúdo do tesouro" aria-busy={busy}>
    <header>
      <svg viewBox="0 0 24 24" width="43" height="43" fill="none" aria-hidden="true"><ChestGlyph open/></svg>
      <div><strong>{gm?'Conteúdo do tesouro':'Escolha o que levar'}</strong>
        <small>{stock.size===1?'1 tipo de item':stock.size+' tipos de item'} · {marker.revealed?'Público':'Reservado'}</small></div>
    </header>
    {blocked&&<p>{blocked}</p>}
    <div className="cache-stock">
      {rows.map(([itemId,n])=>{
        const item=items.find(i=>i.id===itemId);
        const Icon=itemId===null?Coins:item?icons[item.type]??Package:Package;
        const label=itemId===null?'Ouro':item?.name??'Item ausente';
        const expanded=selected===itemId;
        const key=JSON.stringify([itemId,n]);
        return <div key={key} className="cache-row" data-expanded={expanded}>
          <div>
            <button type="button" className="cache-line" aria-expanded={expanded} aria-label={label+' × '+n} onClick={()=>{choose(expanded?undefined:itemId);report('')}}>
              <Icon size={16}/><span>{label}{item&&origin(item)}</span><b>{itemId===null?n+' PO':'×'+n}</b><ChevronDown size={13}/>
            </button>
            {item&&<GearOffer campaign={campaign} hero={myCharacter} item={item} gm={gm} compact/>}
          </div>
          {expanded&&<div className="cache-fold">
            {item&&<p>{item.type} · {(item.weight??0).toLocaleString('pt-BR')} kg · {item.valueGold??0} PO por unidade</p>}
            {item?.description&&<p className="cache-description">{item.description}</p>}
            {itemId!==null&&!item?<p>{gm?'Remova a referência ou restaure o item.':'Peça ao mestre para revisar o item.'}</p>:
            <Amount label={label} initial={gm?n:1} max={gm?Number.MAX_SAFE_INTEGER:n} gm={gm} disabled={busy||!!blocked}
              apply={quantity=>submit({kind:gm?'set':'take',itemId,quantity,expected:n})}/>}
            {gm&&itemId!==null&&<button type="button" className="cache-remove" disabled={busy} onClick={()=>submit({kind:'set',itemId,quantity:0,expected:n})}><Trash2 size={12}/> Remover do baú</button>}
          </div>}
        </div>
      })}
    </div>
    {issue&&<p role="alert">{issue}</p>}
    {gm?<div className="cache-catalog">
      <label><Search size={14}/><input type="search" aria-label="Buscar no compêndio" placeholder="Nome ou categoria" value={query} onChange={e=>search(e.target.value)}/>
        <input type="number" min="1" aria-label="Unidades a adicionar" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      {query.trim()&&!matches.length&&<p>Nenhum item encontrado.</p>}
      <div>{matches.map(item=><button key={item.id} type="button" disabled={busy||!Number.isSafeInteger(Number(amount))||Number(amount)<1}
        title={item.description} onClick={()=>{const expected=stock.get(item.id)??0;submit({kind:'set',itemId:item.id,expected,quantity:expected+Number(amount)})}}>
        <Plus size={13}/><span>{item.name}{origin(item)}<small>{item.damageFormula||item.type} · {item.valueGold??0} PO</small></span>
        <b>{stock.has(item.id)?'×'+stock.get(item.id):''}</b></button>)}</div>
    </div>:<>
      {invalid&&<p>Há itens inválidos. Ainda é possível retirar os demais separadamente.</p>}
      <button type="button" className="cache-all" disabled={busy||!!blocked||invalid} onClick={()=>submit({kind:'all',contents:treasureContents(marker)})}>
        <ArrowDownToLine size={15}/>{busy?'Recolhendo…':'Pegar tudo'}
      </button>
    </>}
  </section>
}
