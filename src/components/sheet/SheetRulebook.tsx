import { Shield, Heart, Sparkles, Footprints, Dices } from 'lucide-react';
import type { ComputedCharacterStats } from '../../shared/rulesEngine';
import type { CampaignSettings } from '../../shared/types';
import { TacticalRules } from './TacticalRules';

export function SheetRulebook({stats, settings}: {stats: ComputedCharacterStats; settings: CampaignSettings}) {
  const rows = [
    {label: 'Defesa', value: stats.defense, details: stats.defenseBreakdown, Icon: Shield},
    {label: 'Iniciativa', value: (stats.initiative >= 0 ? '+' : '') + stats.initiative, details: stats.initiativeBreakdown, Icon: Dices},
    {label: 'Deslocamento', value: stats.speed + ' m', details: stats.speedBreakdown, Icon: Footprints},
    {label: 'Vida máxima', value: stats.maxHp, details: stats.maxHpBreakdown, Icon: Heart},
    {label: 'Mana máxima', value: stats.maxMp, details: stats.maxMpBreakdown, Icon: Sparkles},
  ];
  return <div className="rulebook"><TacticalRules settings={settings} />
    <section className="sheet-leaf"><h3>Como os valores são calculados</h3>{rows.map(({label,value,details,Icon}) =>
      <details key={label}><summary><Icon size={16}/><span>{label}</span><b>{value}</b></summary>
        <ul>{details.map((line,index) => <li key={index}>{line}</li>)}</ul></details>)}</section>
  </div>;
}
