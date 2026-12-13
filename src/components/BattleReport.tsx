import { Heart, Swords, Zap } from 'lucide-react';
import { useState } from 'react';
import type { CombatMvpSummary } from '../shared/types';

const columns = [
  { key: 'damage', label: 'Dano', title: 'Maior dano', leader: 'topDamageDealer', icon: Swords },
  { key: 'healing', label: 'Cura', title: 'Maior cura', leader: 'topHealer', icon: Heart },
  { key: 'crits', label: 'Críticos', title: 'Mais críticos', leader: 'topCrits', icon: Zap },
] as const;

export function BattleReport({ summary, displayName }: { summary: CombatMvpSummary; displayName: (name: string) => string }) {
  const [sort, setSort] = useState<typeof columns[number]['key']>('damage');
  const rows = [...summary.participants].sort((a,b) => b[sort] - a[sort]);
  return <div className="battle-report">
    <div className="battle-laurels">{columns.map(({ key, title, icon: Icon, leader }) => {
      const star = summary[leader];
      return <section key={key} data-stat={key}><h3><Icon size={15}/>{title}</h3>
        <strong>{star ? displayName(star.name) : '—'}</strong><b>{star?.value ?? 0}</b>
      </section>;
    })}</div>
    {rows.length > 0 ? <table><caption>Placar da batalha</caption><thead><tr><th scope="col">Participante</th>
      {columns.map(c => <th scope="col" key={c.key} aria-sort={sort === c.key ? 'descending' : 'none'}>
        <button type="button" title={'Ordenar por ' + c.label.toLowerCase()} onClick={() => setSort(c.key)}>{c.label}{sort === c.key && ' ↓'}</button>
      </th>)}</tr></thead>
      <tbody>{rows.map((p,i) => <tr key={p.name+i}><th scope="row">{displayName(p.name)}</th>
        {columns.map(c => <td key={c.key} data-selected={sort === c.key}>{p[c.key]}</td>)}</tr>)}</tbody>
      <tfoot><tr><th scope="row">Total</th><td>{summary.totalDamageDealt}</td><td>{summary.totalHealingDone}</td>
        <td>{rows.reduce((count,p) => count + p.crits,0)}</td></tr></tfoot>
    </table> : <p>Nenhum dano, cura ou crítico registrado neste combate.</p>}
  </div>;
}
