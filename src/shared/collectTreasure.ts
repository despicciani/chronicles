import {parcelId,receiveLoot,lootProblem} from './parcel';
import {getGridSpanDistance,getConditionVisualTransform,resolveViewedMapId} from './rulesEngine';
import type {CampaignState,Character,GmMapMarker,RollLogEntry,TacticalMap} from './types';

export type TreasureChoice =
  | {kind:'all';contents:string}
  | {kind:'take'|'set';itemId:string|null;expected:number;quantity:number};
export type TreasureReply={error?:string;message?:string;empty?:boolean};

export function treasureContents(marker:GmMapMarker){
  return JSON.stringify([marker.lootGold??0,marker.lootItems??[],marker.stockRevision??0]);
}
export function treasureRange(c:CampaignState,map:TacticalMap,marker:GmMapMarker,hero?:Character){
  const t=hero&&map.tokens.find(t=>t.type==='character'&&t.referenceId===hero.id);
  if(!hero||!t)return 'Seu herói precisa estar neste mapa.';
  if(hero.hp<=0)return 'Sem PV para recolher o tesouro.';
  const size=getConditionVisualTransform(hero.activeConditionIds,c).size??t.size??1;
  const dist=getGridSpanDistance(t.x,t.y,size,marker.x,marker.y,1,c.settings.gridSquareMeters||1.5);
  if(dist.squares>1)return 'Aproxime-se do tesouro · '+dist.meters.toLocaleString('pt-BR')+' m de distância.';
}

export function takeTreasure(prev:CampaignState,mapId:string,markerId:string,heroId:string,gm:boolean,choice:TreasureChoice):
  {state:CampaignState;reply:TreasureReply;receipt?:RollLogEntry}{
  const reject=(error='O conteúdo mudou. Confira o que restou.')=>({state:prev,reply:{error}});
  const map=prev.maps.find(m=>m.id===mapId);
  const marker=map?.gmMarkers?.find(m=>m.id===markerId);
  const hero=prev.characters.find(h=>h.id===heroId);
  if(!map||!marker||!choice||(!gm&&(!hero||map.id!==resolveViewedMapId(prev,'player',heroId)||
    (!marker.revealed&&!marker.visibleToCharacterIds?.includes(heroId)))))return reject('Tesouro indisponível.');
  if(!gm){
    const error=treasureRange(prev,map,marker,hero);
    if(error)return reject(error);
  }
  const revision=(prev.lootRevision??0)+1;
  let gold=marker.lootGold??0;
  let items=marker.lootItems??[];
  const update=(remove:boolean)=>prev.maps.map(m=>m!==map?m:{...m,gmMarkers:m.gmMarkers?.flatMap(d=>
    d!==marker?[d]:remove?[]:[{...d,lootGold:gold,lootItems:items,stockRevision:revision}])});
  let coins=0;
  let taken:typeof items=[];
  if(choice.kind==='all'){
    if(choice.contents!==treasureContents(marker))return reject();
    taken=items;coins=gold;items=[];gold=0;
  }else{
    const {itemId,expected,quantity,kind}=choice;
    if(!['set','take'].includes(kind)||!Number.isSafeInteger(quantity)||quantity<0||
      (itemId!==null&&(!itemId||typeof itemId!=='string')))return reject();
    const matching=items.filter(i=>i.itemId===itemId);
    const available=itemId===null?gold:matching.reduce((n,i)=>n+i.quantity,0);
    if(available!==expected)return reject();
    if(kind==='set'){
      if(!gm||!['chest','item'].includes(marker.kind)||(quantity===available&&!(itemId&&matching.length&&quantity===0)))return reject();
      if(itemId&&quantity){
        const issue=lootProblem(prev.compendium.items.find(i=>i.id===itemId),quantity);
        if(issue)return reject(issue);
      }
    }else{
      if(!quantity||quantity>available||!Number.isSafeInteger(available)||matching.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<=0))return reject();
      if(itemId)taken=[{itemId,quantity}];else coins=quantity;
    }
    const left=kind==='set'?quantity:available-quantity;
    if(itemId===null)gold=left;
    else{
      const index=items.findIndex(i=>i.itemId===itemId);
      items=items.filter(i=>i.itemId!==itemId);
      if(left)items.splice(index<0?items.length:index,0,{itemId,quantity:left});
    }
    if(kind==='set')return {state:{...prev,maps:update(false),lootRevision:revision},reply:{}};
  }
  if(!hero||hero.hp<=0||!Number.isSafeInteger(coins)||coins<0||(!coins&&!taken.length)||
    !Number.isSafeInteger((hero.gold??0)+coins))return reject();
  let inventory=hero.inventory;
  const labels:string[]=[];
  for(const line of taken){
    const item=prev.compendium.items.find(i=>i.id===line.itemId);
    if(!item)return reject('Item ausente no compêndio. Peça ao mestre para revisar o tesouro.');
    const next=receiveLoot(inventory,item,line.quantity,'inv-'+parcelId());
    if(!next)return reject('Quantidade inválida. Nada foi recolhido.');
    inventory=next;
    labels.push(line.quantity+' × '+item.name);
  }
  if(coins)labels.push(coins+' PO');
  const message=labels.join(', ');
  const empty=items.length===0&&gold===0;
  const receipt:RollLogEntry={id:'treasure-'+parcelId(),timestamp:new Date().toISOString(),rollerName:hero.name,
    rollerRole:gm?'gm':'player',rollerPlayerId:hero.ownerPlayerId,rollerColor:hero.playerColor||hero.tokenColor,
    diceSkin:hero.diceSkin||'gold',title:'Tesouro coletado · '+marker.title,formula:'Saque',individualRolls:[],
    total:coins,isSecret:!marker.revealed,details:hero.name+' pegou '+message+'.'};
  return {state:{...prev,lootRevision:revision,maps:update(empty),
    characters:prev.characters.map(h=>h===hero?{...hero,gold:(hero.gold??0)+coins,inventory}:h),
    rollLog:[receipt,...prev.rollLog].slice(0,120)},receipt,reply:{message,empty}};
}

export function collectTreasure(prev:CampaignState,mapId:string,markerId:string,heroId:string,gm:boolean){
  const marker=prev.maps.find(m=>m.id===mapId)?.gmMarkers?.find(d=>d.id===markerId);
  return marker?takeTreasure(prev,mapId,markerId,heroId,gm,{kind:'all',contents:treasureContents(marker)}).state:prev;
}

// A delayed sheet or map edit must never refill a partly emptied chest.
export function preserveTreasure(live:CampaignState,incoming:CampaignState){
  const seen=incoming.lootRevision??0;
  return incoming.maps.map(map=>{
    const old=live.maps.find(m=>m.id===map.id);
    if(!old)return map;
    return {...map,gmMarkers:map.gmMarkers?.flatMap(d=>{
      const current=old.gmMarkers?.find(m=>m.id===d.id);
      if(!current)return d.lootGold||d.lootItems?.length?[]:[d];
      if((current.stockRevision??0)<=seen)return [d];
      return [{...d,lootItems:current.lootItems,lootGold:current.lootGold,stockRevision:current.stockRevision}];
    })};
  });
}
