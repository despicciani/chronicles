import {Flask,type tinctures} from './Flask';
import {Backpack,Check,FlaskRound,Gem,Mail,Package,RefreshCcw,Search,Shield,Shirt,Sparkles,Swords,Zap} from 'lucide-react';
import {inventoryCategories,inventoryCategory,isMagical,type InventoryCategory} from '../shared/weaponRules';
import {renderSubtypeIcon} from './EquipmentPaperdoll';
import {itemCharges} from '../shared/rulesEngine';
import type {CampaignState,Character,InventoryEntry,ItemDef} from '../shared/types';
import {searchText} from '../utils/searchText';
import './packBrowser.css';

const emblems={Arma:Swords,Armadura:Shirt,Escudo:Shield,Acessório:Gem,Consumível:FlaskRound,Equipamento:Package,Carta:Mail};
type Filters={category:InventoryCategory|'';query:string;equipped:boolean;magic:boolean;charged:boolean};
export const emptyPack:Filters={category:'',query:'',equipped:false,magic:false,charged:false};

export function browsePack(hero:Character,book:CampaignState['compendium'],filters:Filters){
  const needle=searchText(filters.query);
  const items=new Map(book.items.map(i=>[i.id,i]));
  const counts=new Map<InventoryCategory,number>();
  let total=0;
  const entries=hero.inventory.flatMap(inv=>{
    const item=items.get(inv.itemId);
    if(!item||filters.equipped&&!inv.equipped||filters.magic&&!isMagical(item))return [];
    if(filters.charged&&!(itemCharges(item,inv).chargesRemaining>0))return [];
    const category=inventoryCategory(item);
    const ability=item.grantedAbilityId?book.abilities.find(a=>a.id===item.grantedAbilityId):undefined;
    if(needle&&!searchText([item.name,item.description,item.damageType,item.damageFormula,inv.customNotes,
      inventoryCategories[category],ability?.name,ability?.description].join(' ')).includes(needle))return [];
    counts.set(category,(counts.get(category)||0)+1);
    total++;
    return !filters.category||filters.category===category?[{inv,item,ability}]:[];
  });
  return {counts,total,entries};
}
export function PackBrowser({value,update,counts,total}:{value:Filters;update:(v:Filters)=>void;
  counts:Map<InventoryCategory,number>;total:number}){
  const active=value.category||value.query||value.magic||value.equipped||value.charged;
  return <div className="armory-pack-filters satchel">
    <div className="satchel-search">
      <label><Search size={15}/><input type="search" placeholder="Nome, efeito ou nota" aria-label="Buscar na mochila"
        value={value.query} onChange={e=>update({...value,query:e.target.value})}/></label>
      {([['equipped','Equipados',Check],['magic','Mágicos',Sparkles],['charged','Com cargas',Zap]] as const).map(([key,label,Icon])=>
        <button type="button" key={key} aria-pressed={value[key]} onClick={()=>update({...value,[key]:!value[key]})}><Icon size={14}/>{label}</button>)}
      <button type="button" title="Limpar filtros" aria-label="Limpar filtros" disabled={!active} onClick={()=>update(emptyPack)}><RefreshCcw size={15}/></button>
    </div>
    <div className="satchel-tabs" role="group" aria-label="Categorias da mochila">
      {(['',...Object.keys(inventoryCategories)] as Filters['category'][]).map(key=>{
        const Icon=key?emblems[key]:Backpack;
        const count=key?counts.get(key)||0:total;
        const label=key?inventoryCategories[key]:'Tudo';
        return <button key={key} type="button" title={label+' · '+count} aria-label={label}
          aria-pressed={value.category===key} data-empty={!count} onClick={()=>update({...value,category:key})}>
          <Icon size={17}/><span>{label}</span><b>{count}</b>
        </button>;
      })}
    </div>
  </div>;
}

export function PackMark({item,src,equipped,flask}:{item:ItemDef;flask?:keyof typeof tinctures;src?:string;equipped:boolean}){
  const Icon=emblems[inventoryCategory(item)]||Package;
  return <i className="satchel-mark" aria-hidden="true" data-magic={isMagical(item)}>
    {src?<img src={src} draggable={false} alt=""/>:flask?<Flask kind={flask}/>:item.type==='Arma'?renderSubtypeIcon('mainHand',item,true):<Icon size={22}/>}
    {equipped&&<Check size={16}/>}
  </i>;
}
export function PackPower({inv,item,name}:{inv:InventoryEntry;item:ItemDef;name?:string}){
  const {maxCharges,chargesRemaining,recharge}=itemCharges(item,inv);
  if(!maxCharges&&!name)return null;
  return <div className="satchel-power" data-empty={!!maxCharges&&!chargesRemaining}>
    {name&&<strong>{name}</strong>}
    {maxCharges>0&&<>
      {maxCharges<=10&&<span aria-hidden="true">{Array.from({length:maxCharges},(_,i)=><i key={i} data-lit={i<chargesRemaining}/>)}</span>}
      <b>{chargesRemaining}/{maxCharges} cargas</b> · {recharge}
    </>}
  </div>;
}
