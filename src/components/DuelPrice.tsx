import {ArrowRight, Droplet, Gem, Heart, Hourglass, Swords} from 'lucide-react';
import type {CampaignState,CombatDuelState} from '../shared/types';
import {combatOnMap} from '../shared/mapCombat';
import {getCharacterCustomResourceState,itemCharges} from '../shared/rulesEngine';
import {getAbilityUsesRemaining} from '../shared/abilityResources';
import {npcMana} from '../shared/npcMana';
import './duelPrice.css';

function Balance({label,current,amount=1}:{label:string;current:number;amount?:number}){
  return <>{label} <b>{current}</b><ArrowRight size={13} aria-label="passa a"/><strong key={current-amount}>{current-amount}</strong></>;
}

export function DuelPrice({campaign:c,duel:d}:{campaign:CampaignState;duel:CombatDuelState}){
  const hero=c.characters.find(h=>h.id===d.attackerCharacterId);
  const mapId=d.cost?.mapId||c.activeMapId;
  const token=c.maps.find(m=>m.id===mapId)?.tokens.find(t=>t.id===d.attackerTokenId);
  const npc=token?.type==='npc'?c.npcs.find(n=>n.id===token.referenceId):undefined;
  const combat=combatOnMap(c,mapId);
  const cb=combat.active?combat.combatants.find(b=>b.id===d.cost?.combatantId||b.tokenId===d.attackerTokenId):undefined;
  const cost=d.actionCost||'Padrão';
  const action=d.isLegendaryAction?'Ação lendária':!cb?null:d.isReadyReactionTrigger?'Reação preparada':
    cost==='Padrão'?(d.isWeaponAttack&&cb.extraAttacksRemaining?'Ataque extra':'Ação'):
    cost==='Bônus'?'Ação bônus':cost==='Movimento'?'Todo o movimento restante':cost;
  const id=d.costResourceId||'mp';
  const def=c.compendium.customResources?.find(r=>r.id===id);
  const hp=hero&&id==='hp';
  const amount=d.costMp||0;
  const current=npc?npcMana(npc).current:!hero?undefined:hp?hero.hp:id==='mp'?hero.mp:
    def?getCharacterCustomResourceState(hero,def).current:undefined;
  const label=hp?'PV':npc||id==='mp'?c.settings.resourceShort||'PM':def?.shortName||def?.name||'Recurso';
  const entry=hero?.inventory.find(i=>i.id===d.chargedInventoryEntryId);
  const item=entry&&c.compendium.items.find(i=>i.id===entry.itemId);
  const charge=item&&entry?itemCharges(item,entry):undefined;
  const last=charge?.chargesRemaining===1&&item?.rechargeType==='consumable';
  const technique=hero?.customAbilities.find(a=>a.id===d.cost?.abilityId)||c.compendium.abilities.find(a=>a.id===d.cost?.abilityId);
  const uses=hero?getAbilityUsesRemaining(hero,technique):null;
  const showPool=amount>0&&current!==undefined;
  if(!action&&!showPool&&!item&&uses===null)return null;
  return <div className="duel-price" aria-label="Custo ao rolar" aria-live="polite">
    {action&&<span><Swords size={14}/>{action}</span>}
    {showPool&&<span data-pool={hp?'life':'mana'}>{hp?<Heart size={14}/>:<Droplet size={14}/>}
      <Balance label={label} current={current} amount={amount}/></span>}
    {item&&charge&&entry&&<span data-pool={last?'life':'item'}><Gem size={14}/>
      <em>{item.name}</em>
      {last?(entry.quantity>1?'Última carga · consome 1 unidade':'Última carga · consome o item'):
        charge.maxCharges?<Balance label="Cargas" current={charge.chargesRemaining}/>:'Ilimitado'}
    </span>}
    {uses!==null&&<span><Hourglass size={14}/><Balance label="Usos" current={uses}/></span>}
  </div>;
}
