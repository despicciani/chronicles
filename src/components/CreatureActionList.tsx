import { NpcSkillButton } from './NpcSkillButton';
import { creatureAbility, npcSkillManaCost } from '../shared/npcMana';
import { BookOpen, Crosshair, Dices, Search, Swords } from 'lucide-react';
import { useState } from 'react';
import type { Compendium, MonsterAttack, NpcEntry } from '../shared/types';
import {damageBounds} from '../shared/weaponRules';
import { creatureRoll, creatureDamageFormula, formatSigned } from '../shared/rulesEngine';
import { searchText } from '../utils/searchText';
import { AbilityIcon } from './AbilityIcon';

const areaNames = { sphere: 'Esfera', cone: 'Cone', line: 'Linha', cube: 'Cubo' };

export function CreatureActionList({ npc, attacks, traits, compendium, roll, resolveAssetUrl, mapAction, resolveDice=(s)=>s||'' }: {
  resolveDice?:(formula?:string)=>string;
  mapAction?:{name:string;blocked?:string;aim:(attack:MonsterAttack)=>void};
  npc?: NpcEntry; attacks: MonsterAttack[]; traits: string[]; compendium: Compendium;
  roll: (attack: MonsterAttack) => void; resolveAssetUrl: (url: string) => string;
}) {
  const [query, setQuery] = useState('');
  const term = searchText(query);
  const visibleAttacks = attacks.filter(a => searchText([a.name, a.damageType, a.actionType, a.notes].join(' ')).includes(term));
  const visibleTraits = traits.filter(trait => searchText(trait).includes(term));
  return <div className="creature-repertoire">
    {mapAction&&<div className="repertoire-origin"><Crosshair size={16}/><strong>{mapAction.name}</strong>
      <span>{mapAction.blocked||'Mirar abre o mapa. Rolar faz uma rolagem avulsa.'}</span>
    </div>}
    <label className="repertoire-search"><Search size={16} aria-hidden="true"/>
      <input type="search" aria-label="Buscar ataque ou traço" placeholder="Buscar ataque, dano ou traço" value={query} onChange={e => setQuery(e.target.value)}/>
    </label>
    {visibleAttacks.length > 0 && <section><h3><Swords size={16}/> Ataques e ações</h3>
      <ul>{visibleAttacks.map((attack, index) => {
        const ability = creatureAbility(attack, compendium.abilities);
        const plan=creatureRoll(attack,ability);
        const cost=npcSkillManaCost(ability);
        const save = compendium.skills.find(s => s.id === plan.saveId);
        const damage=resolveDice(creatureDamageFormula(attack,ability));
        const bounds=damage&&damageBounds(damage);
        const range=bounds&&bounds.min!==bounds.max?bounds.min+'–'+bounds.max:damage;
        const canRoll=!!(plan.formula||damage.trim());
        const action=plan.area?'Posicionar':plan.move?'Mover':'Mirar';
        const condition = compendium.conditions.find(c => c.id === attack.applyConditionId);
        const details = [attack.actionType, attack.range, attack.aoeShape && [areaNames[attack.aoeShape],
          attack.aoeSizeMeters && attack.aoeSizeMeters + ' m'].filter(Boolean).join(' '),
          save && [save.name,'CD '+(resolveDice(attack.saveDcFormula||ability?.saveDcFormula)||12)].join(' · '),
          condition?.name].filter(Boolean);
        return <li key={index}>
          <span className="repertoire-icon"><AbilityIcon ability={ability || attack} resolveAssetUrl={resolveAssetUrl} size={21}/></span>
          <div><h4>{attack.name}</h4>
            {damage&&<p className="repertoire-damage">{plan.formula && formatSigned(plan.bonus)+' no acerto · '}{range} {attack.damageType}
              {damage!==range&&<small> ({damage})</small>}</p>}
            {details.length > 0 && <p>{details.join(' · ')}</p>}
            {attack.notes && <p>{attack.notes}</p>}
          </div>
          <div className="repertoire-actions">
            {mapAction&&<NpcSkillButton npc={npc} cost={cost} disabled={!!mapAction.blocked}
              aria-label={action+' · '+attack.name} title={mapAction.blocked||action+' com '+mapAction.name}
              onClick={()=>mapAction.aim(attack)}><Crosshair size={15}/> {action}</NpcSkillButton>}
            {canRoll&&<NpcSkillButton npc={npc} cost={cost} type="button" aria-label={'Rolar ' + attack.name + (npc ? ' · ' + cost + ' PM' : '')}
              title="Rolagem avulsa, sem aplicar no mapa" onClick={() => roll(attack)}><Dices size={15}/> Rolar</NpcSkillButton>}
          </div>
        </li>;
      })}</ul>
    </section>}
    {visibleTraits.length > 0 && <section><h3><BookOpen size={16}/> Magias e traços</h3>
      {visibleTraits.map((trait,index) => <p className="repertoire-trait" key={index}>{trait}</p>)}
    </section>}
    {!visibleAttacks.length && !visibleTraits.length && <p role="status">{term ? 'Nenhum ataque ou traço corresponde à busca.' : 'Use a edição para adicionar ataques e traços.'}</p>}
  </div>;
}
