import { Crown, Dices, Swords } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { formatSigned, maskHiddenNameForRole } from '../shared/rulesEngine';
import { OrnateDivider, OrnateFrame } from './OrnateFrame';
import { TokenPortrait } from './TokenPortrait';

export const InitiativeCeremonyOverlay: React.FC = () => {
  const { campaign, role, initiativeCeremony, showInitiativeCeremony } = useCampaignFields('campaign', 'role', 'initiativeCeremony', 'showInitiativeCeremony');
  const [stage, setStage] = useState<'rolling' | 'revealed' | 'sorted'>('rolling');
  const roster = useRef<HTMLDivElement>(null);
  const priorPositions = useRef(new Map<string, number>());

  useEffect(() => {
    priorPositions.current.clear();
    if (!initiativeCeremony) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStage('sorted');
      return;
    }
    setStage('rolling');

    const t1 = window.setTimeout(() => {
      setStage('revealed');
    }, 950);

    const t2 = window.setTimeout(() => {
      roster.current?.querySelectorAll<HTMLElement>('[data-seat]').forEach(row => {
        priorPositions.current.set(row.dataset.seat!, row.offsetTop);
      });
      setStage('sorted');
    }, 1550);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [initiativeCeremony]);

  const orderedEntries = useMemo(() => {
    if (!initiativeCeremony) return [];
    if (stage === 'sorted') return initiativeCeremony.entries;
    const publicName = (entry: typeof initiativeCeremony.entries[number]) =>
      maskHiddenNameForRole(entry.name, role, campaign, entry.id.replace(/^cer-/, ''));
    return [...initiativeCeremony.entries].sort((a,b) => publicName(a).localeCompare(publicName(b), 'pt-BR'));
  }, [initiativeCeremony, stage, role, campaign]);

  useLayoutEffect(() => {
    if (stage !== 'sorted') return;
    const animations: Animation[] = [];
    roster.current?.querySelectorAll<HTMLElement>('[data-seat]').forEach(row => {
      const previous = priorPositions.current.get(row.dataset.seat!);
      if (previous !== undefined && previous !== row.offsetTop) {
        animations.push(row.animate([{ transform: `translateY(${previous - row.offsetTop}px)` }, { transform: 'none' }],
          { duration: 360, easing: 'cubic-bezier(.2,.75,.25,1)' }));
      }
    });
    priorPositions.current.clear();
    return () => animations.forEach(animation => animation.cancel());
  }, [stage]);

  if (!initiativeCeremony) return null;

  return (
    <div
      data-modal-overlay="true"
      role="dialog" aria-modal="true" aria-labelledby="initiative-heading"
      className="fixed inset-0 z-[73] bg-[#040508]/84 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <OrnateFrame
        accentColor="#b89146"
        cornerSize={16}
        className="initiative-register rpg-panel rpg-grain rounded-lg max-w-2xl w-full animate-herald-unfurl"
      >
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 text-[#d4ad5c] font-display font-bold text-[11px] uppercase tracking-[0.24em]">
            <Swords className="w-3.5 h-3.5" />
            <span>O Combate Começou</span>
            <Swords className="w-3.5 h-3.5" />
          </div>
          <h2 id="initiative-heading" className="font-chronicle font-black text-3xl chronicle-gold-text">
            Ordem de Iniciativa
          </h2>
          <p role="status" className="font-lore italic text-base text-[#c3b599]">
            {stage === 'rolling'
              ? 'Rolando iniciativa…'
              : stage === 'revealed'
              ? 'Resultados dos dados'
              : `${orderedEntries.length} ${orderedEntries.length === 1 ? 'combatente' : 'combatentes'} na ordem de turno`}
          </p>
        </div>

        <OrnateDivider />

        <div className="initiative-register-list" ref={roster} data-phase={stage}>
          {orderedEntries.map((entry, idx) => {
            const isFirst = stage === 'sorted' && idx === 0;
            const entryTokId = entry.id.startsWith('cer-') ? entry.id.slice(4) : undefined;
            const displayEntryName = maskHiddenNameForRole(entry.name, role, campaign, entryTokId);

            return (
              <div
                key={entry.id}
                data-seat={entry.id} data-first={isFirst}
                className={`rpg-card rounded px-4 py-2.5 flex items-center justify-between gap-3 transition-all duration-500 ${
                  isFirst
                    ? 'border-[#d4ad5c] bg-[#221c12]'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded flex items-center justify-center font-mono-dice font-bold text-xs shrink-0 ${
                      isFirst
                        ? 'bg-[#d4ad5c] text-[#140e04]'
                        : 'rpg-socket text-[#d4ad5c]'
                    }`}
                  >
                    {stage === 'sorted' ? (isFirst ? <Crown className="w-4 h-4" /> : `${idx + 1}º`) : '—'}
                  </div>

                  <TokenPortrait
                    name={displayEntryName}
                    imageUrl={entry.imageUrl}
                    playerColor={entry.color}
                    frameStyle={entry.frameStyle || (entry.type === 'character' ? 'gold' : 'crimson')}
                    sizePx={40}
                  />

                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate flex items-center gap-2 text-[#ece4d5]">
                      <span>{displayEntryName}</span>
                      {isFirst && (
                        <span className="text-[9px] font-display uppercase tracking-wider px-1.5 py-0.5 rounded-[2px] bg-[#2c2313] text-[#e8c683] border border-[#b89146]/55">
                          Age Primeiro
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-dice text-[#a69b88]">
                      d20 {stage === 'rolling' ? '' : `(${entry.d20Roll}) `}{formatSigned(entry.bonus)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Dices
                    className={`w-4 h-4 ${
                      stage === 'rolling' ? 'animate-dice-rolling text-[#d4ad5c]' : 'text-[#6c6457]'
                    }`}
                  />
                  <span
                    className="font-mono-dice font-black text-2xl w-10 text-right"
                    style={{ color: isFirst ? '#e8c683' : entry.color }}
                  >
                    {stage === 'rolling' ? '…' : entry.total}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => showInitiativeCeremony(null)}
            className="rpg-btn-primary px-8 py-2.5 rounded text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {stage === 'sorted' && <Swords className="w-4 h-4" />}
            <span>{stage === 'sorted' ? 'Começar Batalha' : 'Continuar'}</span>
          </button>
        </div>
      </OrnateFrame>
    </div>
  );
};
