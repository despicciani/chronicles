import { NpcSkillButton } from './NpcSkillButton';
import { creatureAbility, npcSkillManaCost } from '../shared/npcMana';
import { BookOpen, Dices, Search, Swords } from 'lucide-react';
import { useState } from 'react';
import type { Compendium, MonsterAttack, NpcEntry } from '../shared/types';
import { formatSigned } from '../shared/rulesEngine';
import { searchText } from '../utils/searchText';
import { AbilityIcon } from './AbilityIcon';

const areaNames = { sphere: 'Esfera', cone: 'Cone', line: 'Linha', cube: 'Cubo' };

export function CreatureActionList({ npc, attacks, traits, compendium, roll, resolveAssetUrl }: {
  npc?: NpcEntry; attacks: MonsterAttack[]; traits: string[]; compendium: Compendium;
  roll: (attack: MonsterAttack) => void; resolveAssetUrl: (url: string) => string;
}) {
  const [query, setQuery] = useState('');
  const term = searchText(query);
  const visibleAttacks = attacks.filter(a => searchText([a.name, a.damageType, a.actionType, a.notes].join(' ')).includes(term));
  const visibleTraits = traits.filter(trait => searchText(trait).includes(term));
  return <div className="creature-repertoire">
    <label className="repertoire-search"><Search size={16} aria-hidden="true"/>
      <input type="search" aria-label="Buscar ataque ou traço" placeholder="Buscar ataque, dano ou traço" value={query} onChange={e => setQuery(e.target.value)}/>
    </label>
    {visibleAttacks.length > 0 && <section><h3><Swords size={16}/> Ataques e ações</h3>
      <ul>{visibleAttacks.map((attack, index) => {
        const ability = creatureAbility(attack, compendium.abilities);
        const save = compendium.skills.find(s => s.id === attack.saveSkillId);
        const condition = compendium.conditions.find(c => c.id === attack.applyConditionId);
        const details = [attack.actionType, attack.range, attack.aoeShape && [areaNames[attack.aoeShape],
          attack.aoeSizeMeters && attack.aoeSizeMeters + ' m'].filter(Boolean).join(' '),
          save && [save.name, attack.saveDcFormula && 'CD ' + attack.saveDcFormula].filter(Boolean).join(' · '),
          condition?.name].filter(Boolean);
        return <li key={index}>
          <span className="repertoire-icon"><AbilityIcon ability={ability || attack} resolveAssetUrl={resolveAssetUrl} size={21}/></span>
          <div><h4>{attack.name}</h4>
            {attack.damageType && <p className="repertoire-damage">{formatSigned(attack.attackBonus)} no acerto · {attack.damageFormula} {attack.damageType}</p>}
            {details.length > 0 && <p>{details.join(' · ')}</p>}
            {attack.notes && <p>{attack.notes}</p>}
          </div>
          {attack.damageType && <NpcSkillButton npc={npc} cost={npcSkillManaCost(ability)} type="button" aria-label={'Rolar ' + attack.name + (npc ? ' · ' + npcSkillManaCost(ability) + ' PM' : '')} onClick={() => roll(attack)}><Dices size={15}/> Rolar</NpcSkillButton>}
        </li>;
      })}</ul>
    </section>}
    {visibleTraits.length > 0 && <section><h3><BookOpen size={16}/> Magias e traços</h3>
      {visibleTraits.map((trait,index) => <p className="repertoire-trait" key={index}>{trait}</p>)}
    </section>}
    {!visibleAttacks.length && !visibleTraits.length && <p role="status">{term ? 'Nenhum ataque ou traço corresponde à busca.' : 'Use a edição para adicionar ataques e traços.'}</p>}
  </div>;
}
