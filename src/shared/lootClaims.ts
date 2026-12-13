import {receiveLoot} from './parcel';
import type { ActiveLootChest, CampaignState, CombatLogEntry, LootReceipt } from './types';

export type LootShare={heroId:string;quantity:number};
export type LootClaim =
  | {chestId:string;kind:'item'|'split'|'gold';itemId?:string}
  | {chestId:string;kind:'assign';itemId:string;definitionId:string;expected:number;shares:LootShare[]};

export function evenShares(ids:string[],quantity:number):LootShare[]{
  if(!ids.length)return [];
  const each=Math.floor(quantity/ids.length),bonus=quantity%ids.length;
  return ids.map((heroId,i)=>({heroId,quantity:each+Number(i<bonus)})).filter(s=>s.quantity>0);
}

export function personalLoot(chest:ActiveLootChest,heroId?:string){
  const totals=new Map<string,LootReceipt>();
  for(const row of chest.receipts||[]){
    if(row.heroId!==heroId)continue;
    const key=row.itemId?'item:'+row.itemId:'gold';
    totals.set(key,{...row,quantity:row.quantity+(totals.get(key)?.quantity||0)});
  }
  return [...totals.values()];
}

export function claimLoot(state:CampaignState,claim:LootClaim,heroId?:string,gm=false):CampaignState {
  const chest=state.activeLootChest;
  if(!chest?.open||chest.id!==claim.chestId)return state;
  const assigning=claim.kind==='assign';
  if(assigning&&!gm)return state;
  const hero=assigning?undefined:state.characters.find(c=>c.id===heroId);
  const updated={...chest};
  let characters=state.characters;
  const receipts:LootReceipt[]=[];
  const revision=(state.lootRevision||0)+1;
  let summary:string;
  if(claim.kind==='item'||claim.kind==='assign'){
    const entry=chest.items.find(i=>i.id===claim.itemId);
    if(!entry||entry.claimedBy||!Number.isSafeInteger(entry.quantity)||entry.quantity<=0)return state;
    const definition=state.compendium.items.find(i=>i.id===entry.itemId);
    if(!definition)return state;
    if(claim.kind==='assign'&&(claim.definitionId!==definition.id||claim.expected!==entry.quantity))return state;
    const shares=claim.kind==='assign'?claim.shares:hero?[{heroId:hero.id,quantity:entry.quantity}]:[];
    if(!Array.isArray(shares)||!shares.length||shares.length>characters.length)return state;
    const amounts=new Map<string,number>();
    let remaining=entry.quantity;
    for(const line of shares){
      if(!line||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>remaining||
        amounts.has(line.heroId)||!characters.some(c=>c.id===line.heroId))return state;
      amounts.set(line.heroId,line.quantity);
      remaining-=line.quantity;
    }
    const names:string[]=[];
    const base='loot-'+chest.id+'-'+entry.id;
    characters=characters.slice();
    for(const [index,c] of characters.entries()){
      const quantity=amounts.get(c.id);
      if(!quantity)continue;
      const inventory=receiveLoot(c.inventory,definition,quantity,assigning?base+'-'+c.id:base);
      if(!inventory)return state;
      characters[index]={...c,inventory};
      names.push(c.name+' ×'+quantity);
      receipts.push({heroId:c.id,name:definition.name,itemId:definition.id,quantity});
    }
    const credited=assigning?names.join(' · '):hero!.name;
    // A remainder gets a fresh id. Replaying a stale request cannot claim it.
    updated.items=chest.items.map(i=>i===entry?{...i,quantity:i.quantity-remaining,claimedBy:credited}:i);
    if(remaining){
      let id='remainder-'+revision;
      while(chest.items.some(i=>i.id===id))id+='-copy';
      updated.items.push({id,itemId:definition.id,quantity:remaining});
    }
    summary=assigning?'distribuiu '+definition.name+' do '+chest.title+' · '+credited:
      'pegou '+entry.quantity+'× '+definition.name+' do '+chest.title;
  }else if(claim.kind==='split'||claim.kind==='gold'){
    if(!Number.isSafeInteger(chest.gold)||chest.gold<=0||chest.goldClaimedBy)return state;
    const recipients=claim.kind==='split'?characters.filter(c=>!chest.recipientIds||chest.recipientIds.includes(c.id)):hero?[hero]:[];
    if(!recipients.length)return state;
    const shares=evenShares(recipients.map(c=>c.id),chest.gold);
    const amounts=new Map(shares.map(s=>[s.heroId,s.quantity]));
    if(recipients.some(c=>!Number.isSafeInteger((c.gold||0)+(amounts.get(c.id)||0))))return state;
    characters=characters.map(c=>{
      const quantity=amounts.get(c.id);
      if(!quantity)return c;
      receipts.push({heroId:c.id,name:'PO',quantity});
      return {...c,gold:(c.gold||0)+quantity};
    });
    summary=claim.kind==='split'?'dividiu '+chest.gold+' PO · '+recipients.map(c=>c.name+' +'+(amounts.get(c.id)||0)).join(', '):
      'recolheu '+chest.gold+' PO';
    updated.gold=0;
    updated.goldClaimedBy=claim.kind==='split'?summary:hero!.name;
  }else return state;
  updated.receipts=[...(chest.receipts||[]),...receipts];
  const log:CombatLogEntry={id:'loot-'+chest.id+'-'+revision,timestamp:new Date().toISOString(),
    category:'system',actorKind:hero?'hero':'system',actorName:hero?.name||'Mestre',summary};
  return {...state,lootRevision:revision,characters,activeLootChest:updated,combatLog:[...(state.combatLog||[]),log].slice(-120)};
}
