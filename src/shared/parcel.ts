import type {CampaignState, Character, CombatLogEntry, InventoryEntry, ItemDef} from './types';
import {syncCampaignDerivedCharacterStats} from './rulesEngine';

export const VAULT_ID = '@party-vault';

export function vaultStock(c:CampaignState){
  return {id:VAULT_ID,name:'Baú do grupo',gold:c.groupTreasury?.gold??0,
    inventory:c.groupTreasury?.inventory??[],revision:c.groupTreasury?.revision??0,
    unlocked:c.groupTreasury?.unlocked===true};
}

export type Parcel = {
  vaultRevision?:number;
  id:string; campaignId:string; from:string; to:string; gold:number; balance:number;
  lines: Array<{entry:InventoryEntry; quantity:number}>;
};

export function parcelId(){
  return Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
}

// A stack represents one open consumable followed by unopened units.
// Never fold notes, charges or an equipped item into unrelated stock.
export function receiveStock(inventory:InventoryEntry[], entry:InventoryEntry, item?:ItemDef){
  const plain=(i:InventoryEntry)=>!i.equipped && !i.customNotes && i.chargesRemaining==null;
  const stack=plain(entry) && !item?.maxCharges && inventory.find(i=>i.itemId===entry.itemId && plain(i));
  if(stack && Number.isSafeInteger(stack.quantity+entry.quantity))return inventory.map(i=>i===stack?{...i,quantity:i.quantity+entry.quantity}:i);
  let id=entry.id;
  while(inventory.some(i=>i.id===id))id+='-copy';
  const {equippedSlot:_,...rest}=entry;
  return [...inventory,{...rest,id,equipped:false}];
}

export function lootProblem(item:ItemDef|undefined,quantity:number){
  if(!item)return 'Item ausente no compêndio';
  if(!Number.isSafeInteger(quantity)||quantity<=0)return 'Quantidade inválida';
  if(item.maxCharges&&item.rechargeType!=='consumable'&&quantity>10000)
    return 'Divida os equipamentos recarregáveis em lotes de até 10.000 cópias';
}

// Recharging equipment needs an independent counter per copy. Consumables
// advance to the next unit of the stack when the current charges run out.
export function receiveLoot(inventory:InventoryEntry[],item:ItemDef,quantity:number,baseId:string){
  if(lootProblem(item,quantity))return;
  if(!item.maxCharges||item.rechargeType==='consumable')
    return receiveStock(inventory,{id:baseId+'-0',itemId:item.id,quantity,equipped:false},item);
  const ids=new Set(inventory.map(e=>e.id));
  const result=inventory.slice();
  for(let i=0;i<quantity;i++){
    let id=baseId+'-'+i;
    while(ids.has(id))id+='-copy';
    ids.add(id);
    result.push({id,itemId:item.id,quantity:1,equipped:false});
  }
  return result;
}

export function makeParcel(c:CampaignState,from:Pick<Character,'id'|'gold'|'inventory'>,to:string,gold:number,quantities:Record<string,number>):Parcel{
  return {id:parcelId(),vaultRevision:from.id===VAULT_ID?vaultStock(c).revision:undefined,campaignId:c.id,from:from.id,to,gold,balance:from.gold,
    lines:from.inventory.filter(i=>quantities[i.id]>0).map(entry=>({entry:{...entry},quantity:quantities[entry.id]}))};
}

export function transferParcel(c:CampaignState,p:Parcel,actor:{gm:boolean;playerId?:string}):CampaignState{
  if(!p||p.campaignId!==c.id||typeof p.id!=='string'||!/^[\da-f]{32}$/.test(p.id))throw Error('Confira a campanha e prepare a entrega novamente.');
  const vault=vaultStock(c);
  const withdrawing=p.from===VAULT_ID, depositing=p.to===VAULT_ID;
  const sender=c.characters.find(h=>h.id===p.from),recipient=c.characters.find(h=>h.id===p.to);
  const from=withdrawing?vault:sender, to=depositing?vault:recipient;
  const hero=withdrawing?recipient:sender;
  if(!from||!to||from===to||!hero)throw Error('Escolha outro herói para receber a entrega.');
  if(!actor.gm && (!actor.playerId || actor.playerId!==hero.ownerPlayerId))throw Error('Você não controla mais este herói.');
  if(!actor.gm && hero.hp<=0)throw Error('Um herói com 0 PV não pode entregar ou retirar itens.');
  if(withdrawing && !actor.gm && !vault.unlocked)throw Error('Só o mestre pode distribuir o conteúdo do baú.');
  if(withdrawing && vault.revision!==p.vaultRevision)throw Error('O baú mudou. Confira a retirada novamente.');
  const id='parcel-'+p.id;
  if(c.combatLog?.some(e=>e.id===id))throw Error('Entrega já registrada. Confira a Crônica.');
  if((p.gold>0 && !Number.isSafeInteger(from.gold))||!Number.isSafeInteger(p.gold)||p.gold<0||(p.gold>0&&p.gold>from.gold)||
    (p.gold>0 && (p.balance!==from.gold||!Number.isSafeInteger(to.gold+p.gold))))throw Error('O saldo mudou ou é insuficiente. Confira o ouro.');
  if(!Array.isArray(p.lines)||p.lines.length>from.inventory.length||(!p.gold&&!p.lines.length))throw Error('Confira o conteúdo da entrega.');
  const sent=new Map<string,number>();
  const items:NonNullable<CombatLogEntry['parcel']>['items']=[];
  let receiving=to.inventory;
  for(const line of p.lines){
    const expected=line?.entry;
    const current=from.inventory.find(i=>i.id===expected?.id);
    const item=c.compendium.items.find(i=>i.id===current?.itemId);
    if(!current||!item||sent.has(current.id)||!Number.isSafeInteger(line.quantity)||line.quantity<1||
       line.quantity>current.quantity||!Number.isSafeInteger(current.quantity)||
       current.quantity!==expected.quantity||current.itemId!==expected.itemId||current.customNotes!==expected.customNotes||
       current.equipped!==expected.equipped||current.equippedSlot!==expected.equippedSlot||
       current.chargesRemaining!==expected.chargesRemaining)throw Error('A mochila mudou. Confira os itens e as quantidades.');
    sent.set(current.id,line.quantity);
    const incoming={...current,id:id+'-'+items.length,quantity:line.quantity,equipped:false};
    // Keep a partially used unit with the sender when only part of the stack is handed over.
    if(line.quantity<current.quantity && item.maxCharges && item.rechargeType==='consumable')delete incoming.chargesRemaining;
    receiving=receiveStock(receiving,incoming,item);
    items.push({name:item.name,quantity:line.quantity,charges:item.maxCharges?incoming.chargesRemaining??item.maxCharges:undefined});
  }
  const remaining=from.inventory.flatMap(i=>{
    const n=sent.get(i.id);
    return !n?[i]:n===i.quantity?[]:[{...i,quantity:i.quantity-n}];
  });
  const detail=[...items.map(i=>i.quantity+'× '+i.name+(i.charges!=null?' ('+i.charges+' cargas)':'')),p.gold?p.gold+' PO':''].filter(Boolean).join(' · ');
  const entry:CombatLogEntry={id,timestamp:new Date().toISOString(),category:'system',actorKind:withdrawing?'system':'hero',targetKind:depositing?'system':'hero',
    actorName:from.name,targetName:to.name,actorColor:sender?.playerColor||sender?.tokenColor,targetColor:recipient?.playerColor||recipient?.tokenColor,
    summary:'entregou '+(items.length>1?items.length+' lotes'+(p.gold?' e '+p.gold+' PO':''):detail)+' para',
    detail,parcel:{from:from.id,to:to.id,gold:p.gold,items}};
  return syncCampaignDerivedCharacterStats({...c,lootRevision:(c.lootRevision||0)+1,
    groupTreasury:withdrawing||depositing?{...c.groupTreasury,
      inventory:withdrawing?remaining:receiving, gold:vault.gold+(depositing?p.gold:-p.gold),
      unlocked:vault.unlocked,revision:vault.revision+1
    }:c.groupTreasury,
    characters:c.characters.map(h=>h===from?{...h,inventory:remaining,gold:from.gold-p.gold}:
      h===to?{...h,inventory:receiving,gold:to.gold+p.gold}:h),
    combatLog:[...(c.combatLog||[]),entry].slice(-120)},c);
}
