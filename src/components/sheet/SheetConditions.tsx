import { useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import type { ConditionDef } from '../../shared/types';

export function SheetConditions({ definitions, activeIds, editable, onToggle }: {
  definitions: ConditionDef[]; activeIds: string[]; editable: boolean; onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = definitions.filter(c => activeIds.includes(c.id));
  return <section className="sheet-effects">
    <div className="effect-summary">
      <strong>Condições</strong>
      {active.length === 0 && <span className="effect-none">Nenhuma ativa</span>}
      {active.map(c => <span key={c.id} className="effect-seal" title={c.description}>
        <i style={{ backgroundColor: c.color }} />{c.name}</span>)}
      {editable && <button className="effect-edit" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={14} />{open ? 'Concluir' : 'Alterar'}
      </button>}
    </div>
    {open && editable && <div className="condition-palette">
      {definitions.map(c => {
        const selected = activeIds.includes(c.id);
        return <button type="button" key={c.id} aria-pressed={selected} title={c.description} onClick={() => onToggle(c.id)}>
          {selected ? <Check size={13} /> : <i style={{ backgroundColor: c.color }} />}{c.name}
        </button>;
      })}
    </div>}
  </section>;
}
