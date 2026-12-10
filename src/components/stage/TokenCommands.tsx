import { Eye, Shield, Users, X } from 'lucide-react';
import type { Character, MapToken } from '../../shared/types';
import { TokenPortrait } from '../TokenPortrait';

export function TokenQuickActions({ onSheet, onLocate, onFocusTable }: {
  onSheet?: () => void; onLocate: () => void; onFocusTable?: () => void;
}) {
  return <div className="token-primary">
    {onSheet && <button type="button" onClick={onSheet}><Shield size={15}/>Ficha</button>}
    <button type="button" title="Centralizar apenas a minha câmera neste token" onClick={onLocate}><Eye size={15}/>Localizar</button>
    {onFocusTable && <button type="button" title="Focar a câmera dos jogadores neste token" onClick={onFocusTable}><Users size={15}/>Focar mesa</button>}
  </div>;
}

export function SelectionFaces({ ids, tokens, heroes, onRemove }: {
  ids: string[]; tokens: MapToken[]; heroes: Character[]; onRemove: (id: string) => void;
}) {
  return <div className="selection-faces" aria-label="Tokens selecionados">
    {ids.map(id => {
      const token = tokens.find(t=>t.id===id);
      if (!token) return null;
      const hero = token.type==='character' ? heroes.find(c=>c.id===token.referenceId) : undefined;
      const label = 'Retirar '+token.name+' da seleção';
      return <button type="button" key={id} aria-label={label} title={label} onClick={()=>onRemove(id)}>
        <TokenPortrait name={token.name} imageUrl={hero?.portraitUrl || token.imageUrl}
          frameStyle={hero?.tokenFrameStyle || token.frameStyle} playerColor={hero?.playerColor || token.color} sizePx={29}/>
        <span>{token.name}</span><X size={12}/>
      </button>;
    })}
  </div>;
}
