import {Hourglass,Zap} from 'lucide-react';
import {itemTechnique} from '../shared/itemTechnique';
import type {InventoryChargedAbility} from '../shared/rulesEngine';
import {abilityDamagePreview} from '../shared/weaponRules';
import {useCampaignFields} from '../context/campaign/useCampaign';
import type {Character} from '../shared/types';
import {AbilityIcon} from './AbilityIcon';
import './relicAbility.css';

export function RelicCharge({entry}:{entry:InventoryChargedAbility}){
  const {maxCharges,chargesRemaining}=entry;
  return <span className="relic-charge" data-empty={!!maxCharges&&chargesRemaining===0}>
    {maxCharges>0&&maxCharges<=8&&<span aria-hidden="true">{Array.from({length:maxCharges},(_,i)=>
      <i key={i} data-lit={i<chargesRemaining}/>)}</span>}
    <b>{maxCharges?chargesRemaining+'/'+maxCharges+' cargas':'Ilimitado'}</b>
  </span>;
}

export function RelicAbility({entry,hero,stats,use}:{entry:InventoryChargedAbility;hero:Character;
  stats:Parameters<typeof abilityDamagePreview>[1];use:()=>void}){
  const {role,campaign,resolveAssetUrl}=useCampaignFields('role','campaign','resolveAssetUrl');
  const {ability,itemDef}=entry;
  const view=itemTechnique(entry,hero,campaign,role);
  const hit=abilityDamagePreview(ability,stats,hero);
  return <article className="relic-ability" data-empty={!!view.reason}>
    <header><i><AbilityIcon ability={ability} resolveAssetUrl={resolveAssetUrl} fallbackImage={itemDef.imageUrl}/></i>
      <div><small>{itemDef.name}</small><strong>{ability.name}</strong></div></header>
    <div className="relic-body">
      <RelicCharge entry={entry}/>
      {view.recharge&&<span><Hourglass size={13}/>{view.recharge}</span>}
      {view.limit&&<span>Técnica · {view.limit}</span>}
      <b title={hit?.formula}>{[view.label,hit?.label,ability.range].filter(Boolean).join(' · ')}</b>
      {ability.description&&<p>{ability.description}</p>}
    </div>
    <button type="button" disabled={!!view.reason} onClick={use}>
      <Zap size={14}/>{view.reason||'Ativar sem gastar '+(campaign.settings.resourceShort||'PM')}
    </button>
  </article>;
}
