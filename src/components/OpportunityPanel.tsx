import {visitCombatMap} from '../shared/mapCombat';
import {MapPinned,ArrowRight, CornerDownRight, Swords, Zap} from 'lucide-react';
import {opportunityPair} from '../shared/opportunityMap';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {computeCharacterStats,isTokenIncapacitated,isTokenNameHiddenFromPlayers} from '../shared/rulesEngine';
import {damageBounds,damagePreview,weaponAccess,weaponAttackFormula} from '../shared/weaponRules';
import type {MapToken} from '../shared/types';
import {TokenPortrait} from './TokenPortrait';
import {NpcSkillButton} from './NpcSkillButton';
import './opportunity.css';

export function OpportunityPanel(){
  const {campaign,updateCampaign,role,myCharacter,viewedMapId,opportunityPrompt:p,opportunityQueueCount:count,
    triggerOpportunityPrompt,startCombatDuel,activeDuel,activeSavePrompt,counterspellPrompt,fallDamagePrompt}
    =useCampaignFields('campaign','updateCampaign','role','myCharacter','viewedMapId','opportunityPrompt','opportunityQueueCount',
      'triggerOpportunityPrompt','startCombatDuel','activeDuel','activeSavePrompt','counterspellPrompt','fallDamagePrompt');
  if(!p||activeDuel||activeSavePrompt||(counterspellPrompt&&!counterspellPrompt.resolved)||fallDamagePrompt)return null;
  const gm=role==='gm';
  const map=opportunityPair(campaign,p)?.map;
  const source=map?.tokens.find(t=>t.id===p.reactorTokenId);
  const target=map?.tokens.find(t=>t.id===p.targetTokenId);
  const pass=()=>triggerOpportunityPrompt(null,p.id);
  if(!map||!source||!target)return gm?<aside className="opp-panel">
    <p>Os dois combatentes já não estão no mesmo mapa.</p>
    <button type="button" onClick={pass}>Descartar reação</button>
  </aside>:null;
  const here=map.id===viewedMapId&&map.id===campaign.activeMapId;
  if(!here&&!gm)return null;
  const owner=source.type==='character'?campaign.characters.find(h=>h.id===source.referenceId):undefined;
  const npc=source.type==='npc'?campaign.npcs.find(n=>n.id===source.referenceId):undefined;
  const respond=gm||!!myCharacter&&(owner?.id===myCharacter.id||source.controlledByCharacterId===myCharacter.id);
  const combatant=here&&campaign.combat.active?campaign.combat.combatants.find(c=>c.tokenId===source.id):undefined;
  const unavailable=!here?'Abra o mapa '+map.name+' para reagir.':
    combatant?.reactionAvailable===false?'Reação já usada':
    isTokenIncapacitated(source,owner,campaign.compendium.conditions)||owner?.hp===0?'Sem condições de reagir':
    !p.attacks.length?'Nenhum ataque disponível':undefined;
  const stats=respond&&owner?computeCharacterStats(owner,campaign):undefined;
  function person(tok:MapToken,first:boolean){
    const hidden=!gm&&(tok.isHidden||isTokenNameHiddenFromPlayers(tok,campaign)||(tok.stealthTotal!=null && (!myCharacter || tok.referenceId!==myCharacter.id)));
    const name=hidden?'???':tok.name;
    const hero=tok.type==='character'?campaign.characters.find(h=>h.id===tok.referenceId):undefined;
    return <div className="opp-person">
      <TokenPortrait name={name} sizePx={32} imageUrl={hidden?undefined:tok.imageUrl||hero?.portraitUrl}
        playerColor={hidden?'#888':tok.color} frameStyle={hidden?'runic':tok.frameStyle||hero?.tokenFrameStyle}/>
      <div><small>{first?'Pode reagir':'Saiu do alcance'}</small><strong title={name}>{name}</strong></div>
    </div>;
  }
  return <aside key={p.id} className="opp-panel" aria-label="Golpe de oportunidade" data-waiting={!respond}>
    <header><Zap/>Golpe de oportunidade <small>{count>1?count+' na fila':respond?'Reação':'Aguardando decisão'}</small></header>
    <div role="status" className="opp-pair">{person(source,true)}<ArrowRight/>{person(target,false)}</div>
    {respond&&<>
      {!here&&gm?<button className="opp-return" onClick={()=>updateCampaign(c=>visitCombatMap(c,map.id))}>
        <MapPinned/>Voltar para {map.name}
      </button>:unavailable?<p>{unavailable}</p>:<div className="opp-choices">
        {p.attacks.map((atk,i)=>{
          const access=owner?weaponAccess(owner,atk.weaponItemId,campaign.compendium):undefined;
          const accuracy=owner&&stats&&atk.attackFormula?weaponAttackFormula(atk.attackFormula,stats,owner,!!access?.untrained):atk.attackFormula;
          const preview=owner?damagePreview(atk,stats,owner):undefined;
          const range=damageBounds(atk.damageFormula||'');
          const damage=preview?.label||(range?(range.min===range.max?range.min:range.min+'–'+range.max)+' '+(atk.damageType||''):atk.damageFormula);
          const label=atk.actionTitle.replace(/ \(Oportunidade\)$/i,'');
          const blocked=access?.blocked||(!atk.attackFormula?.trim()?'Sem fórmula de acerto':undefined);
          return <NpcSkillButton key={i} npc={npc} cost={atk.costMp} disabled={!!blocked}
            data-skill-name={label} data-skill-cost="Reação" data-skill-reason={blocked}
            data-skill-detail={['Acerto '+accuracy,'Dano '+(preview?.formula||atk.damageFormula)].join(' · ')}
            onClick={()=>startCombatDuel({...atk,opportunityId:p.id},target)}>
            <Swords/><span>{label}<small>{blocked||damage}{access?.untrained&&!blocked?' · Desvantagem':''}</small></span>
          </NpcSkillButton>;
        })}
      </div>}
      <button type="button" className="opp-pass" onClick={pass} title="Ignorar Reação">
        <CornerDownRight/>Passar reação {count>1&&<small>· Próxima da fila</small>}
      </button>
    </>}
  </aside>;
}
