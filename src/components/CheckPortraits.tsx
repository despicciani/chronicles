import { Check, Clock, X } from 'lucide-react';
import type { Character, SkillCheckRequest } from '../shared/types';
import { TokenPortrait } from './TokenPortrait';

export function CheckPortraits({ heroes, results, testLabel, revealOutcome, ownId }: {
  heroes: Character[]; results: SkillCheckRequest['results']; testLabel: (id: string) => string;
  revealOutcome: boolean; ownId?: string;
}) {
  const ids = [...new Set([...heroes.map(h => h.id), ...results.map(r => r.characterId)])];
  return <ul className="check-portraits" aria-label="Rolagens dos participantes" aria-live="polite">
    {ids.map(id => {
      const hero = heroes.find(h => h.id === id);
      const roll = results.find(r => r.characterId === id);
      const name = hero?.name || roll?.characterName || '';
      const state = !roll ? 'pending' : !revealOutcome ? 'rolled' : roll.passed ? 'pass' : 'fail';
      return <li key={id} data-state={state}>
        <div className="check-likeness">
          <TokenPortrait name={name} imageUrl={hero?.portraitUrl} frameStyle={hero?.tokenFrameStyle}
            playerColor={hero?.playerColor || roll?.playerColor || '#bca98b'} sizePx={40}/>
          {roll && <b className="check-die" aria-label={'Total '+roll.total}
            title={roll.d20 != null ? 'd20 natural: '+roll.d20+' · Total: '+roll.total : 'Total da rolagem'}>{roll.total}</b>}
        </div>
        <strong>{name}{id === ownId && ' (você)'}</strong><small>{testLabel(id)}</small>
        <span>{state === 'pending' ? <><Clock size={11}/> Aguarda</> : state === 'rolled' ? 'Rolou' :
          state === 'pass' ? <><Check size={12}/> Sucesso</> : <><X size={12}/> Falha</>}</span>
      </li>;
    })}
  </ul>;
}
