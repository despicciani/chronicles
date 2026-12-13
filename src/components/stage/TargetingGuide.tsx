import { Crosshair, Footprints, Scan, Sparkles } from 'lucide-react';
import {attackRange} from '../../shared/attackRange';
import type { PendingAttackChoice } from '../../shared/types';

export function TargetingGuide({ action, squareMeters, targets, resource, icon, onCancel }: {
  targets: string[]; icon: React.ReactNode; resource: string; action: PendingAttackChoice; squareMeters: number; onCancel: () => void;
}) {
  const {meters:range,mode}=attackRange(action.range,action.actionTitle);
  const displayedRange = action.isTeleport && !action.jumpMapId && range <= squareMeters ? 9 : range;
  const Icon = action.jumpMapId ? Footprints : action.isTeleport ? Sparkles : action.aoeShape ? Scan : Crosshair;
  const hint = action.jumpMapId ? 'Clique em uma casa livre para aterrissar.' : action.isTeleport
    ? action.teleportRequiresSight === false ? 'Escolha uma casa livre.' : 'Escolha uma casa livre à vista.'
    : action.aoeShape ? 'Posicione a área e clique para conjurar.' : 'Clique no alvo no mapa.';
  const rotates = !action.isTeleport && (action.aoeShape === 'cone' || action.aoeShape === 'line');
  return <aside className="targeting-guide" data-kind={action.jumpMapId || action.isTeleport ? 'movement' : action.aoeShape ? 'area' : 'target'}>
    <div className="prepared-emblem">{icon || <Icon size={23} aria-hidden="true"/>}</div>
    <div role="status"><strong>{action.actionTitle}</strong>
      <div className="prepared-cost"><small>{action.attackFormula&&!action.isTeleport&&!action.aoeShape&&
          (action.opportunityId||mode==='melee'?'Corpo a corpo · ':mode==='mixed'?'Misto · ':'À distância · ')}{displayedRange.toLocaleString('pt-BR')} m</small>
        {action.actionCost && <small>{{'Padrão':'Ação','Bônus':'Ação bônus','Reação':'Reação','Livre':'Livre','Movimento':'Movimento'}[action.actionCost]}</small>}
        {!!action.costMp && <small>{action.costMp} {resource}</small>}
      </div>
      <span>{hint} {rotates && <><kbd>R</kbd> para girar.</>} {action.isTeleport && !action.jumpMapId && 'Sem ataque de oportunidade.'}</span>
      {targets.length > 0 && <span className="prepared-target" title={targets.join(', ')}><Crosshair size={12}/> {targets.slice(0,2).join(', ')}{targets.length > 2 && ' +' + (targets.length-2)}</span>}
    </div>
    <button type="button" onClick={onCancel} title="Cancelar mira (Esc)">Cancelar <kbd>Esc</kbd></button>
  </aside>;
}
