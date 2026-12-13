import type {CampaignState,Character,EquipSlot,ItemDef} from './types';
import {computeCharacterStats,resolveItemEquipSlot} from './rulesEngine';
import {damagePreview,weaponAccess,weaponAttackFormula} from './weaponRules';
import {criticalFaces,criticalMultiplier} from './criticalDice';

type Entry=Character['inventory'][number];
function slotOf(entry:Entry,item?:ItemDef){
  return entry.equippedSlot||(item&&resolveItemEquipSlot(item));
}

// Preview and actual equip both resolve the current inventory, including legacy slots.
export function changeEquipment(hero:Character,items:ItemDef[],id:string,destination?:EquipSlot){
  const target=hero.inventory.find(e=>e.id===id);
  const item=target&&items.find(i=>i.id===target.itemId);
  if(!target||!item||item.type==='Consumível'||item.type==='Carta')return hero;
  const slot=slotOf(target,item);
  if(!slot||destination&&(destination!==slot||target.equipped))return hero;
  return {...hero,inventory:hero.inventory.map(e=>{
    if(e===target)return {...e,equipped:!e.equipped,equippedSlot:e.equipped?undefined:slot};
    if(!target.equipped&&e.equipped&&slotOf(e,items.find(i=>i.id===e.itemId))===slot)
      return {...e,equipped:false,equippedSlot:undefined};
    return e;
  })};
}

// One hypothetical unit, never merged with a real stack or a second equipped copy.
export function tryOn(hero:Character,item:ItemDef,chargesRemaining?:number){
  if(item.type==='Carta'||item.type==='Consumível'||!resolveItemEquipSlot(item))return;
  let id='preview-'+item.id;
  while(hero.inventory.some(entry=>entry.id===id))id+='-copy';
  const entry={id,itemId:item.id,quantity:1,equipped:false,chargesRemaining};
  return {id,hero:{...hero,inventory:[...hero.inventory,entry]}};
}

export function compareEquipment(hero:Character,c:CampaignState,id:string){
  const {items,attributes,skills}=c.compendium;
  const next=changeEquipment(hero,items,id);
  if(next===hero)return;
  const before=computeCharacterStats(hero,c),after=computeCharacterStats(next,c);
  const changes:{label:string;from:number;to:number}[]=[];
  function add(label:string,from:number,to:number){
    if(from!==to)changes.push({label,from,to});
  }
  const metrics={defense:'Defesa',maxHp:'PV máximos',maxMp:'PM máximos',speed:'Deslocamento',initiative:'Iniciativa',
    passivePerception:'Percepção passiva',attackBonusExtra:'Bônus de acerto',damageBonusExtra:'Bônus de dano'} as const;
  for(const key of Object.keys(metrics) as (keyof typeof metrics)[])add(metrics[key],before[key],after[key]);
  for(const a of attributes)add(a.name,before.attributes[a.id].value,after.attributes[a.id].value);
  const tests=skills.flatMap(s=>{
    const describe=(st:typeof before)=>{
      const v=st.skills[s.id];
      return [v.total,...v.diceBonuses].join(' + ');
    };
    const from=describe(before),to=describe(after);
    return from===to?[]:[{label:s.name,from,to}];
  });
  const dice=(['attackDiceBonuses','damageDiceBonuses','saveDiceBonuses'] as const).flatMap((key,i)=>{
    const from=before[key].join(' + ')||'—',to=after[key].join(' + ')||'—';
    return from===to?[]:[{label:['Dados de acerto','Dados de dano','Dados de resistência'][i],from,to}];
  });
  const linked=(hero.customAttacks||[]).flatMap(a=>{
    if(!a.weaponItemId)return [];
    const available=(h:Character)=>!weaponAccess(h,a.weaponItemId,c.compendium).blocked;
    const enabled=available(next);
    return enabled===available(hero)?[]:[{name:a.name,enabled}];
  });
  function describe(h:Character,other:Character,stats:typeof before){
    const entry=h.inventory.find((e,i)=>e.equipped&&!other.inventory[i].equipped);
    const item=entry&&items.find(i=>i.id===entry.itemId);
    if(!item)return;
    const untrained=weaponAccess(h,item.id,c.compendium).untrained;
    const attack=item.attackFormula&&[weaponAttackFormula(item.attackFormula,stats,h,untrained),
      ...stats.attackBonusExtra?[stats.attackBonusExtra]:[],...stats.attackDiceBonuses].join(' + ').replace(/\+\s*-/g,'− ');
    const max=Math.max(0,Math.floor(item.maxCharges??0));
    const charges=max?Math.max(0,Math.min(max,entry?.chargesRemaining??max))+'/'+max+' cargas':undefined;
    const recharge=max?(item.rechargeType==='consumable'?'Consome ao esgotar':item.rechargeType==='short-rest'?'Descanso curto':'Descanso longo'):undefined;
    const power=c.compendium.abilities.find(a=>a.id===item.grantedAbilityId&&a.actionType!=='Passiva')?.name;
    return {item,name:item.name,charges,recharge,power,attack,untrained,damage:attack&&damagePreview(item,stats,h).label,
      range:attack&&(item.range||'Corpo a corpo (1,5 m)'),
      critical:attack&&item.damageFormula&&/d\d+/i.test(item.damageFormula)?criticalFaces(item.critRange)+' · ×'+criticalMultiplier(item.critMultiplier):undefined};
  }
  const target=hero.inventory.find(e=>e.id===id)!;
  const slot=slotOf(target,items.find(i=>i.id===target.itemId))!;
  return {slot,current:describe(hero,next,before),future:describe(next,hero,after),changes,tests,dice,linked};
}
