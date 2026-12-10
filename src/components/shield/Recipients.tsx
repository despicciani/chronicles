import { Check, LockKeyhole, Users } from 'lucide-react';
import { useState } from 'react';
import type { Character } from '../../shared/types';
import { TokenPortrait } from '../TokenPortrait';

export function useRecipients(heroes: Character[], initialIds?: string[]) {
  const [privateMode, setPrivateMode] = useState(!!initialIds);
  const [selected, setSelected] = useState<string[]>(initialIds || []);
  const ids = privateMode ? selected.filter(id => heroes.some(hero => hero.id === id)) : [];
  return { privateMode, setPrivateMode, ids, valid: !privateMode || ids.length > 0,
    names: heroes.filter(hero => ids.includes(hero.id)).map(hero => hero.name).join(', '),
    toggle: (id: string) => setSelected(prev => prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]) };
}

export function Recipients({ heroes, audience }: { heroes: Character[]; audience: ReturnType<typeof useRecipients> }) {
  return <fieldset className="shield-audience"><legend>Destinatários</legend>
    <div className="shield-options">
      <button type="button" aria-pressed={!audience.privateMode} onClick={() => audience.setPrivateMode(false)}><Users size={15}/> Toda a mesa</button>
      <button type="button" aria-pressed={audience.privateMode} onClick={() => audience.setPrivateMode(true)}><LockKeyhole size={15}/> Escolher heróis</button>
    </div>
    {audience.privateMode && <div className="shield-options shield-heroes">{heroes.map(hero =>
      <button key={hero.id} type="button" aria-pressed={audience.ids.includes(hero.id)} onClick={() => audience.toggle(hero.id)}>
        <span aria-hidden="true"><TokenPortrait name={hero.name} imageUrl={hero.portraitUrl} playerColor={hero.playerColor || hero.tokenColor}
          frameStyle={hero.tokenFrameStyle} sizePx={28}/></span>
        <span>{hero.name}</span><span className="recipient-check" aria-hidden="true">{audience.ids.includes(hero.id) && <Check size={12}/>}</span></button>)}
      {!heroes.length && <p>Nenhum herói na campanha.</p>}</div>}
  </fieldset>;
}
