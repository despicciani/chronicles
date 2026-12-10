import { getEffectiveFlankingMode } from '../../shared/rulesEngine';
import type { CampaignSettings } from '../../shared/types';

type Props = { settings: CampaignSettings; onChange?: (patch: Partial<CampaignSettings>) => void };

export function TacticalRules({ settings, onChange }: Props) {
  const flank = getEffectiveFlankingMode(settings);
  const rules = [
    { label: 'Flanqueamento', value: flank, options: [['off','Desligado'],['advantage','Vantagem'],['plus2','+2 no ataque']],
      change: (v: string) => onChange?.({ flankingMode: v as typeof flank, enableFlanking: v !== 'off' }) },
    { label: 'Defesa dos inimigos', value: settings.showEnemyAcToPlayers ? 'show' : 'hide',
      options: [['hide','Oculta para jogadores'],['show','Visível para jogadores']], change: (v: string) => onChange?.({ showEnemyAcToPlayers: v === 'show' }) },
    { label: 'Terceiro sucesso contra a morte', value: settings.stabilizeOnThirdSave ? 'stable' : 'wake',
      options: [['wake','Recupera 1 PV'],['stable','Estabiliza com 0 PV']], change: (v: string) => onChange?.({ stabilizeOnThirdSave: v === 'stable' }) },
  ];
  return <section className="sheet-leaf tactical-rules"><h3>Regras da campanha</h3>
    <div>{rules.map(rule => <label key={rule.label}><span>{rule.label}</span>{onChange ?
      <select className="rpg-input" value={rule.value} onChange={e => rule.change(e.target.value)}>
        {rule.options.map(([value,name]) => <option key={value} value={value}>{name}</option>)}
      </select> : <strong>{rule.options.find(([value]) => value === rule.value)?.[1]}</strong>}</label>)}</div>
  </section>;
}
