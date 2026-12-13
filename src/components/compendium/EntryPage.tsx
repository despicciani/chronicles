import {consumptionLabel,consumptionProblem} from '../../shared/consumables';
import {abilityRollPlan} from '../../shared/abilityRollPlan';
import {criticalFaces,criticalMultiplier} from '../../shared/criticalDice';
import { classTraining, inventoryCategory, isMagical, weaponClass } from '../../shared/weaponRules';
import { AbilityIcon } from '../AbilityIcon';
import { BookOpen, Dices, Feather, Flame, Footprints, Package, ScrollText, Shield, Swords, Users } from 'lucide-react';
import type { AbilityDef, CampaignState, ClassDef, ConditionDef, ItemDef, RaceDef } from '../../shared/types';

type Entry = AbilityDef | ClassDef | ConditionDef | ItemDef | RaceDef;
type Fact = [string, string | number | undefined];

function describe(entry: Entry, campaign: CampaignState) {
  const { compendium, settings } = campaign;
  const attribute = (id: string) => compendium.attributes.find(a => a.id === id || a.code === id)?.name || id;
  if ('actionType' in entry) {
    const plan=abilityRollPlan(entry,compendium.skills);
    const resource = entry.costResourceId === 'hp' ? 'PV' : compendium.customResources?.find(r => r.id === entry.costResourceId)?.shortName || settings.resourceShort;
    return { Icon: Flame, category: entry.category, facts: [
      ['Ação', entry.actionType], ['Custo', entry.costMp ? entry.costMp + ' ' + resource : 'Sem custo'],
      ['Alcance', entry.range], ['Duração', entry.duration], ['Concentração', entry.requiresConcentration ? 'Sim' : undefined],
      ['Ataque', entry.attackFormula], ['Dano', [entry.damageFormula, entry.damageType].filter(Boolean).join(' ')],
      ['Salvaguarda', compendium.skills.find(s => s.id === entry.saveSkillId)?.name],
      ['CD', entry.saveDcFormula || (plan.useSave?'12':undefined)],
      ['Se passar',plan.useSave&&entry.damageFormula?(entry.halfOnSuccess===false?'Nenhum dano':'Metade do dano'):undefined],
      ['Prioridade',plan.conflict?'Acerto contra CA. Salvaguarda ignorada.':undefined],
    ] as Fact[] };
  }
  if ('hitDie' in entry) return { Icon: Swords, category: 'Classe', facts: [
    ['Dado de vida', 'd' + entry.hitDie], ['Atributo-chave', attribute(entry.keyAttributeId)],
    ['PV por nível', entry.hpPerLevel], [settings.resourceShort + ' por nível', entry.mpPerLevel],
    ['Perícias treinadas', entry.numTrainedSkills], ['Proficiências descritivas', entry.proficiencies?.join(', ')],
    ['Treinamento com armas', classTraining(entry)?.map(k=>k.split(':').slice(1).join(':')).join(', ') || (entry.weaponTraining ? 'Nenhum' : undefined)],
  ] as Fact[] };
  if ('vision' in entry) return { Icon: Users, category: 'Raça', facts: [
    ['Deslocamento', entry.speed + ' m'], ['Tamanho', entry.size], ['Visão', entry.vision],
    ...Object.entries(entry.attributeBonuses || {}).map(([id, n]) => [attribute(id), n > 0 ? '+' + n : n]),
  ] as Fact[] };
  if ('weight' in entry) return { Icon: Package, category: inventoryCategory(entry), facts: [
    ['Mágico', isMagical(entry) ? 'Sim' : undefined],
    ['Classe da arma', inventoryCategory(entry) === 'Arma' ? [weaponClass(entry)?.group, weaponClass(entry)?.family, ...(weaponClass(entry)?.properties ?? [])].filter(Boolean).join(' · ') || 'Classificação pendente' : undefined],
    ['Peso', entry.weight + ' kg'], ['Valor', entry.valueGold + ' PO'], ['Alcance', entry.range],
    ['Ataque', entry.attackFormula],entry.type==='Consumível'
      ?['Ao consumir',consumptionProblem(entry)||consumptionLabel(entry,settings.resourceShort)]
      :['Dano', [entry.damageFormula, entry.damageType].filter(Boolean).join(' ')],
    ['Crítico',inventoryCategory(entry)==='Arma'?criticalFaces(entry.critRange)+' no d20 · dados ×'+criticalMultiplier(entry.critMultiplier):undefined],
    ['Bônus de defesa', entry.defenseBonus], ['Cargas', entry.maxCharges],
  ] as Fact[] };
  return { Icon: Shield, category: 'Condição', facts: [
    ['Ações por turno', entry.extraActions], ['Ações bônus por turno', entry.extraBonusActions],
    ['Ataques de oportunidade', entry.preventsOpportunityAttacks ? 'Impede ao se deslocar' : undefined],
    ['Resistências', entry.resistances?.join(', ')], ['Vulnerabilidades', entry.vulnerabilities?.join(', ')],
    ['Imunidades', entry.immunities?.join(', ')],
    ['Efeito por turno', entry.tickEffect && [entry.tickEffect.mode === 'heal' ? 'Cura' : 'Dano', entry.tickEffect.formula, entry.tickEffect.damageType, entry.tickEffect.trigger === 'start' ? 'no início' : 'no fim'].filter(Boolean).join(' ')],
  ] as Fact[] };
}

export function EntryPage({ entry, campaign, canEdit, onOpen, resolveAssetUrl }: {
  entry: Entry; campaign: CampaignState; canEdit: boolean; onOpen: () => void; resolveAssetUrl: (url: string) => string;
}) {
  const { Icon, category, facts } = describe(entry, campaign);
  const image = 'imageUrl' in entry && entry.imageUrl;
  return <article className="codex-entry">
    <header className="codex-entry-title">
      <span className="codex-seal">{'actionType' in entry ? <AbilityIcon ability={entry} resolveAssetUrl={resolveAssetUrl} size={32} /> : image ? <img src={resolveAssetUrl(image)} alt=""/> : <Icon aria-hidden="true"/>}</span>
      <div><small>{category}</small><h3>{entry.name}</h3></div>
      <button className="rpg-btn-ghost" onClick={onOpen}>{canEdit ? <Feather size={15}/> : <BookOpen size={15}/>}
        {canEdit ? 'Editar entrada' : 'Ficha completa'}</button>
    </header>
    {entry.description && <p className="codex-prose">{entry.description}</p>}
    <dl className="codex-facts">{facts.filter(([,v]) => v !== undefined && v !== '').map(([label,value], index) =>
      <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {'customTraits' in entry && !!entry.customTraits?.length && <section><h4><Footprints/>Traços raciais</h4>
      <ul>{entry.customTraits.map((trait,i) => <li key={i}>{trait}</li>)}</ul></section>}
    {'levelFeatures' in entry && !!entry.levelFeatures?.length && <section><h4><ScrollText/>Progressão da classe</h4>
      {entry.levelFeatures.map((feature,i) => <details key={i}><summary>Nível {feature.level} · {feature.featureName}</summary>
        <p className="codex-prose">{feature.description}</p></details>)}</section>}
    {'modifiers' in entry && !!entry.modifiers?.length && <section><h4><Dices/>Modificadores</h4><ul>
      {entry.modifiers.map((m,i) => <li key={i}>{m.label || ({ attribute: 'Atributo', defense: 'Defesa', attack: 'Ataque', damage: 'Dano', skill: 'Perícia', speed: 'Deslocamento', maxHp: 'Vida máxima', maxMp: 'Recurso máximo', initiative: 'Iniciativa', save: 'Salvaguarda' })[m.target]} {m.value > 0 ? '+' : ''}{m.value} {m.diceBonus && '· ' + m.diceBonus}</li>)}</ul></section>}
  </article>;
}
