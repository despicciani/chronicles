import type { ButtonHTMLAttributes } from 'react';
import { Droplet } from 'lucide-react';
import { npcMana } from '../shared/npcMana';
import type { NpcEntry } from '../shared/types';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  npc?: NpcEntry;
  cost?: number;
}

export function NpcSkillButton({ npc, cost = 0, children, disabled, className = '', title, ...props }: Props) {
  const current = npc && npcMana(npc).current;
  const insufficient = current !== undefined && current < cost;
  return (
    <button type="button" {...props} disabled={disabled || insufficient}
      title={insufficient ? `Mana insuficiente: ${current} de ${cost} PM` : title}
      className={`${className} disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed`}>
      {children}
      {npc && <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[10px] font-mono-dice text-sky-200">
        <Droplet size={11} aria-hidden="true"/> {cost} PM
      </span>}
    </button>
  );
}
