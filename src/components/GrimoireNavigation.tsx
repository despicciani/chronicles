import { createContext, useContext } from 'react';
import { BookOpen, Compass, ScrollText, Shield, Skull, Users, Volume2 } from 'lucide-react';

export const volumes = [
  { id: 'compendium', label: 'Regras & Compêndio', short: 'Compêndio', desc: 'Atributos, perícias, magias e itens', Icon: BookOpen, gmOnly: false },
  { id: 'bestiary', label: 'Bestiário', short: 'Bestiário', desc: 'Criaturas, chefes e encontros', Icon: Skull, gmOnly: true },
  { id: 'npcs', label: 'NPCs', short: 'NPCs', desc: 'Aliados, mercadores e facções', Icon: Users, gmOnly: false },
  { id: 'quests', label: 'Missões', short: 'Missões', desc: 'Missões, recompensas e desafios de perícia', Icon: Compass, gmOnly: false },
  { id: 'diary', label: 'Diário', short: 'Diário', desc: 'Crônicas, notas e arquivos', Icon: ScrollText, gmOnly: false },
  { id: 'gm-shield', label: 'Escudo do Mestre', short: 'Escudo', desc: 'Testes, handouts e controle secreto', Icon: Shield, gmOnly: true },
  { id: 'soundboard', label: 'Som & Ambiente', short: 'Som', desc: 'Trilhas sonoras e efeitos', Icon: Volume2, gmOnly: false },
] as const;

type Volume = typeof volumes[number]['id'];
export const GrimoireNavigation = createContext<{ active: string | null; isGM: boolean; open: (id: Volume) => void } | null>(null);

export function VolumeIndex() {
  const nav = useContext(GrimoireNavigation);
  if (!nav) return null;
  return <nav className="book-volumes" aria-label="Volumes do grimório">
    {volumes.filter(v => !v.gmOnly || nav.isGM).map(({id,label,short,Icon}) =>
      <button type="button" key={id} aria-label={label} title={label} aria-current={nav.active === id ? 'page' : undefined}
        onClick={() => nav.open(id)}><Icon size={18} aria-hidden="true"/><span>{short}</span></button>)}
  </nav>;
}
