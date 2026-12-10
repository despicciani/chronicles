import { Dices, Search, Shield, Star } from 'lucide-react';
import { useState } from 'react';
import { formatSigned, type ComputedSkill } from '../../shared/rulesEngine';
import type { SkillDef } from '../../shared/types';
import { searchText } from '../../utils/searchText';

interface Props {
  skills: SkillDef[];
  computed: Record<string, ComputedSkill>;
  favorites: string[];
  canTrain: boolean;
  onTrain: (id: string) => void;
  onFavorite: (id: string) => void;
  onRoll: (name: string, formula: string) => void;
}

const saveOrder = ['for', 'des', 'con', 'int', 'sab', 'car'];
function saveRank(skill: SkillDef) {
  const rank = saveOrder.indexOf(skill.defaultAttributeId);
  return rank < 0 ? saveOrder.length : rank;
}

export function SheetRolls({ skills, computed, favorites, canTrain, onTrain, onFavorite, onRoll }: Props) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const saves = skills.filter(s => s.isSavingThrow).sort((a, b) => saveRank(a) - saveRank(b));
  const regular = skills.filter(s => !s.isSavingThrow);
  const pinned = new Set(regular.filter(s => favorites.includes(s.id)).map(s => s.id));
  const term = searchText(query);
  const visible = regular.filter(s => {
    const stat = computed[s.id];
    return stat && searchText(s.name + ' ' + stat.attrShort).includes(term) &&
      (scope === 'all' || (scope === 'trained' ? stat.trained : pinned.has(s.id)));
  });

  function row(skill: SkillDef) {
    const stat = computed[skill.id];
    if (!stat) return null;
    const saved = pinned.has(skill.id);
    const full = !saved && pinned.size >= 6;
    const save = skill.isSavingThrow;
    const label = save ? `Salvaguarda: ${stat.attrShort} • ${skill.name}` : `Perícia: ${skill.name}`;
    const bonus = [formatSigned(stat.total), ...stat.diceBonuses.map(die => '+' + die)].join(' ');
    return <div key={skill.id} className="folio-roll" data-trained={stat.trained}>
      {canTrain
        ? <input type="checkbox" aria-label={`Proficiência em ${skill.name}`} title={`Proficiência em ${skill.name}`}
            checked={stat.trained} onChange={() => onTrain(skill.id)} />
        : <span className="proficiency-mark" aria-label={stat.trained ? 'Treinada' : 'Sem treinamento'}
            title={stat.trained ? 'Treinada' : 'Sem treinamento'} />}
      <button type="button" className="roll-command" title={stat.breakdown.join(' | ')}
        aria-label={`Rolar ${skill.name} (${bonus})`}
        onClick={() => onRoll(label, ['1d20', String(stat.total), ...stat.diceBonuses].join(' + '))}>
        <span className="roll-name">{skill.name} <small>{stat.attrShort}</small></span>
        <b>{bonus}</b><Dices size={14} aria-hidden="true" />
      </button>
      {!save && <button type="button" className="pin-skill" aria-pressed={saved}
        aria-label={`Fixar ${skill.name} na barra de ações`} disabled={full}
        title={saved ? 'Desafixar da barra de ações' : full ? 'As seis posições estão ocupadas' : 'Fixar na barra de ações'}
        onClick={() => onFavorite(skill.id)}><Star size={14} fill={saved ? 'currentColor' : 'none'} /></button>}
    </div>;
  }

  return <div className="sheet-rolls">
    {saves.length > 0 && <section className="sheet-leaf">
      <h3><Shield size={17} /> Salvaguardas</h3>
      <div className="roll-list">{saves.map(row)}</div>
    </section>}
    <section className="sheet-leaf">
      <div className="leaf-heading"><h3><Dices size={18} /> Perícias</h3>
        <span title="Perícias fixadas na barra de ações">{pinned.size}/6 fixadas</span>
      </div>
      <div className="skill-filters">
        <label><Search size={15} /><input type="search" aria-label="Buscar perícia"
          placeholder="Buscar perícia…" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select aria-label="Filtrar perícias" value={scope} onChange={e => setScope(e.target.value)}>
          <option value="all">Todas</option><option value="trained">Treinadas</option><option value="pinned">Fixadas</option>
        </select>
      </div>
      <div className="roll-list">{visible.map(row)}</div>
      {visible.length === 0 && <p className="skill-empty" role="status">Nenhuma perícia encontrada.
        {(query || scope !== 'all') && <button onClick={() => { setQuery(''); setScope('all'); }}>Limpar filtros</button>}
      </p>}
    </section>
  </div>;
}
