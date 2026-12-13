import {RescuePreview} from './Rescue';
import {FatePreview,FateVerdict} from './Fate';
import {HeartPulse} from 'lucide-react';
import {healingResult} from '../shared/duelImpact';
import {forecast,oddsText} from '../shared/rollForecast';
import { RollMounts } from './RollMounts';
import { MATERIALS } from '../shared/materials';
import { ArrowDown, ArrowUp, Check, Dices, Minus, X } from 'lucide-react';
import React, { useEffect, useId, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import {
  getHeroInspirationPoints,
  buildPreviewDiceForFormula,
  maskHiddenNameForRole,
  maskHiddenNamesInText,
  RollAdvantageMode,
} from '../shared/rulesEngine';
import { DiceSkin, RolledDieVisual } from '../shared/types';
import './roll-chamber.css';

const SKIN_STYLES: Record<
  Exclude<DiceSkin, typeof MATERIALS[number]["id"]>,
  { fill: string; stroke: string; text: string; glow: string }
> = {
  gold: {
    fill: 'url(#grad-gold)',
    stroke: '#fde68a',
    text: '#fffbeb',
    glow: 'rgba(245, 158, 11, 0.7)',
  },
  fire: {
    fill: 'url(#grad-fire)',
    stroke: '#fdba74',
    text: '#fff7ed',
    glow: 'rgba(239, 68, 68, 0.75)',
  },
  ice: {
    fill: 'url(#grad-ice)',
    stroke: '#bae6fd',
    text: '#f0f9ff',
    glow: 'rgba(56, 189, 248, 0.75)',
  },
  emerald: {
    fill: 'url(#grad-emerald)',
    stroke: '#a7f3d0',
    text: '#ecfdf5',
    glow: 'rgba(16, 185, 129, 0.75)',
  },
  amethyst: {
    fill: 'url(#grad-amethyst)',
    stroke: '#e9d5ff',
    text: '#faf5ff',
    glow: 'rgba(168, 85, 247, 0.75)',
  },
  blood: {
    fill: 'url(#grad-blood)',
    stroke: '#fecaca',
    text: '#fef2f2',
    glow: 'rgba(185, 28, 28, 0.8)',
  },
};

const diceFinishes: Partial<Record<DiceSkin, {stroke:string; text:string; glow:string}>> = Object.assign({}, SKIN_STYLES, Object.fromEntries(
  MATERIALS.map(m => [m.id, { stroke: m.edge, text: '#fff8e8', glow: m.mid }])
));

export const PolyhedronShape: React.FC<{
  die: RolledDieVisual;
  displayValue: number | string;
  skin: DiceSkin;
  rolling: boolean;
  isCritDie?: boolean;
  isFumbleDie?: boolean;
  onClick?: () => void;
}> = ({ die, displayValue, skin, rolling, isCritDie, isFumbleDie, onClick }) => {
  const uid = useId().replace(/:/g, '');
  const basePalette = diceFinishes[skin] || SKIN_STYLES.gold;
  const palette = {
    ...basePalette,
    fill: `url(#${uid}-grad-${diceFinishes[skin] ? skin : 'gold'})`,
  };
  const strokeColor = isCritDie
    ? '#facc15'
    : isFumbleDie
    ? '#ef4444'
    : palette.stroke;

  const renderShape = () => {
    switch (die.sides) {
      case 4:
        // Tetrahedral crystal pyramid (d4)
        return (
          <g>
            <polygon
              points="50,8 92,84 8,84"
              fill={palette.fill}
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <line x1="50" y1="8" x2="50" y2="84" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="29" y1="46" x2="71" y2="46" stroke={strokeColor} strokeOpacity="0.3" strokeWidth="1" />
          </g>
        );
      case 6:
        return (
          <g strokeLinejoin="round">
            <path d="M22 12H78L88 22V78L78 88H22L12 78V22Z" fill={palette.fill} stroke={strokeColor} strokeWidth="2.4"/>
            <path d="M22 12H78L73 19H27L19 27V73L12 78V22Z" fill="#fff" opacity=".13"/>
            <path d="M88 22V78L78 88H22L27 81H73L81 73V27Z" fill="#140c10" opacity=".38"/>
            <path d="M26 19H74L81 26V74L74 81H26L19 74V26Z" fill="none" stroke={strokeColor} strokeWidth=".9" opacity=".65"/>
            {[0,90,180,270].map(angle=><path key={angle} transform={'rotate('+angle+' 50 50)'} d="M25 32V25H32L27 27Z" fill={strokeColor} opacity=".8"/>)}
          </g>
        );
      case 8:
        // Faceted diamond octahedron (d8)
        return (
          <g>
            <polygon
              points="50,6 90,50 50,94 10,50"
              fill={palette.fill}
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="50,6 68,50 50,94 32,50"
              fill="rgba(255,255,255,0.08)"
              stroke={strokeColor}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <line x1="10" y1="50" x2="90" y2="50" stroke={strokeColor} strokeOpacity="0.35" strokeWidth="1.2" />
          </g>
        );
      case 10:
      case 100:
        // Decahedron kite shape (d10 / d100)
        return (
          <g>
            <polygon
              points="50,6 90,42 74,88 26,88 10,42"
              fill={palette.fill}
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polyline
              points="50,6 50,58 10,42"
              fill="none"
              stroke={strokeColor}
              strokeOpacity="0.4"
              strokeWidth="1.5"
            />
            <line x1="50" y1="58" x2="90" y2="42" stroke={strokeColor} strokeOpacity="0.4" strokeWidth="1.5" />
          </g>
        );
      case 12:
        // Dodecahedron pentagon (d12)
        return (
          <g>
            <polygon
              points="50,6 88,28 88,72 50,94 12,72 12,28"
              fill={palette.fill}
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="50,24 72,40 64,66 36,66 28,40"
              fill="rgba(255,255,255,0.08)"
              stroke={strokeColor}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          </g>
        );
      case 20:
      default:
        // Full faceted Icosahedron (d20)
        return (
          <g>
            <polygon
              points="50,5 91,27 91,73 50,95 9,73 9,27"
              fill={palette.fill}
              stroke={strokeColor}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path d="M9 27 50 22 24 65Z" fill="#fff" opacity=".15"/><path d="m91 27-15 38 15 8z" fill="#000" opacity=".32"/>
            <g className="roll-face-etch" fill={strokeColor} textAnchor="middle" fontFamily="Georgia,serif" fontSize="8" opacity=".72">
              <text x="23" y="44" transform="rotate(-56 23 44)">8</text><text x="77" y="44" transform="rotate(56 77 44)">14</text>
              <text x="50" y="78" transform="rotate(180 50 76)">2</text>
            </g>
            {/* Top specular facets & lower shadow facet for carved 3D gem depth */}
            <polygon points="50,5 91,27 50,22 9,27" fill="rgba(255,255,255,0.18)" />
            <polygon points="9,73 24,65 76,65 91,73 50,95" fill="rgba(0,0,0,0.28)" />
            <polygon
              points="50,22 76,65 24,65"
              fill="rgba(255,255,255,0.09)"
              stroke={strokeColor}
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <line x1="50" y1="5" x2="50" y2="22" stroke={strokeColor} strokeOpacity="0.5" strokeWidth="1.5" />
            <line x1="9" y1="27" x2="24" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="91" y1="27" x2="76" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="9" y1="73" x2="24" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="91" y1="73" x2="76" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="50" y1="95" x2="24" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="50" y1="95" x2="76" y2="65" stroke={strokeColor} strokeOpacity="0.45" strokeWidth="1.5" />
          </g>
        );
    }
  };

  const isDiscarded = !rolling && Boolean(die.discarded);

  return (
    <div
      onClick={onClick}
      className={`flex flex-col items-center gap-1 transition-all duration-300 ${
        isDiscarded ? 'opacity-45 scale-90 grayscale' : ''
      } ${onClick ? 'cursor-pointer hover:scale-108 active:scale-95' : ''}`}
      title={onClick ? 'Clique no dado para rolar!' : undefined}
    >
      <div
        className={`relative w-24 h-24 flex items-center justify-center ${
          rolling ? 'animate-dice-rolling' : 'animate-dice-tumble'
        }`}
        style={{
          filter: isDiscarded
            ? 'none'
            : `drop-shadow(0 0 ${isCritDie ? '22px' : '12px'} ${
                isCritDie ? 'rgba(216,181,108,0.92)' : palette.glow
              })`,
        }}
      >
        {/* Choreographed Crit / Fumble Impact Halo Ring on Landing */}
        {!rolling && isCritDie && (
          <div className="absolute inset-0 rounded-full border-2 border-[#f4de9e] pointer-events-none animate-crit-burst" />
        )}
        {!rolling && isFumbleDie && (
          <div className="absolute inset-0 rounded-full border-2 border-[#d6575b] pointer-events-none animate-impact-ripple" />
        )}
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <linearGradient id={`${uid}-grad-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id={`${uid}-grad-fire`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#b91c1c" />
              <stop offset="55%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#431407" />
            </linearGradient>
            <linearGradient id={`${uid}-grad-ice`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#0e7490" />
              <stop offset="100%" stopColor="#082f49" />
            </linearGradient>
            <linearGradient id={`${uid}-grad-emerald`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="55%" stopColor="#047857" />
              <stop offset="100%" stopColor="#022c22" />
            </linearGradient>
            <linearGradient id={`${uid}-grad-amethyst`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7e22ce" />
              <stop offset="55%" stopColor="#6b21a8" />
              <stop offset="100%" stopColor="#2e1065" />
            </linearGradient>
            <linearGradient id={`${uid}-grad-blood`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#991b1b" />
              <stop offset="55%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#1f0707" />
            </linearGradient>
            {MATERIALS.filter(m => m.id === skin).map(m =>
              <linearGradient key={m.id} id={uid+'-grad-'+m.id} x2="100%" y2="100%">
                <stop stopColor={m.light}/><stop offset="55%" stopColor={m.mid}/><stop offset="100%" stopColor={m.dark}/>
              </linearGradient>)}
          </defs>
          {renderShape()}
        </svg>
        <span
          className={`die-face-value absolute font-display font-extrabold text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
            die.sides === 4 ? 'mt-4' : ''
          } ${isDiscarded ? 'line-through' : ''}`}
          style={{ color: isCritDie ? '#fef08a' : isFumbleDie ? '#fca5a5' : palette.text }}
        >
          {displayValue}
        </span>
      </div>
      <span
        className={`text-[11px] font-mono-dice font-bold px-2 py-0.5 rounded border ${
          isDiscarded
            ? 'bg-black/50 text-gray-400 border-gray-600/40'
            : die.label && !rolling
            ? 'bg-emerald-950/80 text-emerald-300 border-emerald-400/50'
            : 'bg-black/60 text-amber-200 border-amber-500/30'
        }`}
      >
        d{die.sides}
        {!rolling && die.label ? ` • ${die.label}` : ''}
      </span>
    </div>
  );
};

export const PolyhedralDiceOverlay: React.FC = () => {
  const {
    campaign,
    role,
    activeCutIn,
    latestRollForOverlay,
    dismissRollOverlay,
    pendingManualRoll,
    cancelManualRoll,
    executeManualRoll, activeSavePrompt, myCharacter, rerollSaveWithInspiration, acceptFailedSaveTarget,
  } = useCampaignFields(
    'campaign', 'role', 'activeCutIn', 'latestRollForOverlay', 'dismissRollOverlay',
    'pendingManualRoll', 'cancelManualRoll', 'executeManualRoll', 'activeSavePrompt', 'myCharacter',
    'rerollSaveWithInspiration', 'acceptFailedSaveTarget'
  );
  const [rolling, setRolling] = useState(true);
  const [tickValues, setTickValues] = useState<number[]>([]);
  const [dcInput, setDcInput] = useState({id: '', value: ''});
  const input = dcInput.id === pendingManualRoll?.id ? dcInput.value : '';
  const optionalDc = pendingManualRoll?.allowOptionalDc && input !== '' ? Number(input) : undefined;
  const [chosenManualMode, setChosenManualMode] = useState<RollAdvantageMode>('normal');

  const decision = latestRollForOverlay?.saveDecision;
  const decisionTarget = decision && activeSavePrompt?.id === decision.promptId
    ? activeSavePrompt.targets.find(t => t.tokenId === decision.tokenId) : undefined;
  const decisionHero = decisionTarget?.characterId ? campaign.characters.find(c => c.id === decisionTarget.characterId) : undefined;
  const points = decisionHero ? getHeroInspirationPoints(decisionHero) : 0;
  const holdResult = !pendingManualRoll && decisionTarget?.status === 'failed' && !decisionTarget.applied &&
    points > 0 && (role === 'gm' || myCharacter?.id === decisionTarget.characterId);

  useEffect(() => {
    if (pendingManualRoll) {
      setChosenManualMode(pendingManualRoll.advantageMode);
    }
  }, [pendingManualRoll]);

  useEffect(() => {
    if (!pendingManualRoll || activeCutIn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelManualRoll();
      } else if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') {
          return;
        }
        e.preventDefault();
        executeManualRoll(chosenManualMode, optionalDc);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingManualRoll, activeCutIn, chosenManualMode, optionalDc, cancelManualRoll, executeManualRoll]);

  useEffect(() => {
    if (!latestRollForOverlay || activeCutIn) return;
    const dice = [...(latestRollForOverlay.rolledDice || [])];
    if(latestRollForOverlay.shoveResult)dice.push(latestRollForOverlay.shoveResult.defense);
    if (dice.length === 0) return;

    setRolling(true);
    const interval = window.setInterval(() => {
      setTickValues(dice.map((d) => Math.floor(Math.random() * d.sides) + 1));
    }, 65);

    const stopTimer = window.setTimeout(() => {
      window.clearInterval(interval);
      setRolling(false);
    }, 620);

    const autoClose = holdResult ? undefined : window.setTimeout(() => {
      dismissRollOverlay();
    }, 3900);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stopTimer);
      window.clearTimeout(autoClose);
    };
  }, [latestRollForOverlay, activeCutIn, dismissRollOverlay, holdResult]);

  // Wait for any active Ultimate Cut-In cinema to finish before unfurling dice trays
  if (activeCutIn) return null;

  const log = pendingManualRoll ? null : latestRollForOverlay;
  if (!pendingManualRoll && !log?.rolledDice?.length) return null;
  const roll = pendingManualRoll || log!;
  const dice = pendingManualRoll
    ? pendingManualRoll.allowAdvantageToggle
      ? buildPreviewDiceForFormula(pendingManualRoll.formula, chosenManualMode)
      : pendingManualRoll.previewDice
    : log!.shoveResult?[log!.rolledDice![0],log!.shoveResult.defense]:log!.rolledDice!;
  const contest=log?.shoveResult;
  const healing=healingResult(log,campaign,role==='gm');
  const defenseId = pendingManualRoll?.defenseTargetId || (log?.hitStatus ? log.targetTokenId : undefined);
  const defender = defenseId && campaign.maps.flatMap(map => map.tokens).find(token => token.id === defenseId);
  const defense = log?.hitStatus ? log.targetDefense : defender ? defender.defense : undefined;
  const sheet = defender && (defender.type === 'npc'
    ? campaign.npcs.find(npc => npc.id === defender.referenceId)
    : campaign.compendium.monsters.find(monster => monster.id === defender.referenceId));
  const publicDefense = defender && (defender.type === 'character' ||
    !(defender.hideAcFromPlayers ?? (sheet && sheet.hideAcFromPlayers) ?? !campaign.settings.showEnemyAcToPlayers));
  const threshold = roll.difficulty ?? (defense === undefined ? undefined : role === 'gm' || publicDefense ? defense : '??');
  const passed = log?.checkPassed ?? (log?.hitStatus ? log.hitStatus === 'hit' : undefined);
  const ready = Boolean(pendingManualRoll);
  const settled = Boolean(log && !rolling);
  const close = holdResult ? undefined : ready ? cancelManualRoll : dismissRollOverlay;
  const launch = () => executeManualRoll(chosenManualMode, optionalDc);
  const formula = pendingManualRoll?.displayFormula || roll.formula;
  const tray=pendingManualRoll?.tray;
  const odds=tray ? forecast(tray.formula,chosenManualMode,pendingManualRoll?.difficulty??optionalDc) : undefined;
  const title = maskHiddenNamesInText(roll.title, role, campaign);
  const areaTitle = /^(.*) \(Área ([\d.,]+)m • (\d+) alvo\(s\)\)$/.exec(title);
  const columns = Math.min(5, Math.ceil(dice.length / Math.ceil(dice.length / 5)));
  // Only substitute the face into a simple additive roll whose recorded total agrees.
  const kept = settled ? dice.filter(die => !die.discarded) : [];
  const addition = /^1?d(\d+)\s*([+-])\s*(\d+)$/i.exec(roll.formula.trim());
  const modifier = addition ? Number(addition[3]) * (addition[2] === '-' ? -1 : 1) : 0;
  const showSum = addition && kept.length === 1 && kept[0].sides === Number(addition[1])
    && kept[0].value + modifier === log?.total;
  return (
    <div className="roll-veil" data-decision={holdResult} data-ready={ready} data-modal-overlay="true" data-sub-overlay={ready || undefined} onClick={close}>
      <section className="roll-chamber" role="dialog" aria-modal="true" aria-label={maskHiddenNamesInText(roll.title, role, campaign)}
        onClick={ready ? e => e.stopPropagation() : undefined}>
        <RollMounts/>
          <header><span className="roll-owner"><i style={{background:roll.rollerColor || '#bf985e'}}/>{maskHiddenNameForRole(roll.rollerName,role,campaign)}</span>
            <h2>{pendingManualRoll?.deathCheck||log?.deathResult?'Teste contra a morte':areaTitle ? areaTitle[1] : title}</h2>
            {pendingManualRoll?.rescue&&<RescuePreview plan={pendingManualRoll.rescue}/> }
            {pendingManualRoll?.deathCheck&&<FatePreview check={pendingManualRoll.deathCheck}/>}
            {tray&&<div className="v-roll-info" data-secret={tray.secret}>
              {tray.secret?'Somente o mestre':'Visível à mesa'}{tray.source?' · Ficha de '+tray.source:''}
              {odds?.chance!==undefined&&<b> · {oddsText(odds.chance)} de sucesso</b>}
            </div>}
            {areaTitle && <p className="roll-area-caption">Área de {areaTitle[2]} m · {areaTitle[3]} {areaTitle[3] === '1' ? 'alvo' : 'alvos'}</p>}
            {pendingManualRoll?.deathCheck?.helper&&<p>Ajuda de {maskHiddenNameForRole(pendingManualRoll.deathCheck.helper,role,campaign)}</p>}
            {pendingManualRoll?.subtitle && <p>{maskHiddenNamesInText(pendingManualRoll.subtitle,role,campaign)}</p>}
            {pendingManualRoll?.allowOptionalDc && <label className="roll-threshold"><span>CD opcional</span>
              <input aria-label="Dificuldade opcional" inputMode="numeric" placeholder="Livre" className="rpg-input w-16 text-center" value={input}
                onChange={e => { if (/^\d{0,3}$/.test(e.target.value)) setDcInput({id:pendingManualRoll.id, value:e.target.value}); }}/></label>}
            {threshold !== undefined && <div className="roll-threshold" aria-label={`${roll.difficulty !== undefined ? "Dificuldade" : "Defesa"} ${threshold}`}><span>{roll.difficulty !== undefined ? "CD" : "CA"}</span><strong>{threshold}</strong></div>}
          </header>
        <div className="roll-chart roll-felt" data-many={dice.length > 2} style={{'--pool-columns': columns || 1} as React.CSSProperties}>
          <div className="roll-pool">
            {dice.map((die,i) => <PolyhedronShape key={i} die={contest?{...die,label:i?'Defesa':'Atletismo'}:die}
              skin={contest&&i?(roll.diceSkin==='ice'?'fire':'ice'):roll.diceSkin || 'gold'}
              rolling={Boolean(log && rolling)} displayValue={ready ? `d${die.sides}` : rolling ? tickValues[i] || die.value : die.value}
              isCritDie={settled && !die.discarded && die.sides===20 && die.value===20}
              isFumbleDie={settled && !die.discarded && die.sides===20 && die.value===1}
              onClick={ready ? launch : undefined}/>)}
          </div>
        </div>
        {contest&&log?<div className="vs-result" aria-live="polite" data-moved={contest.moved}>
          <div>{[log.total,contest.total].map((total,i)=>{
            const bonus=total-dice[i].value;
            return <div key={i} data-winner={settled&&(i===0)===contest.moved}>
              <small>{settled?dice[i].value+(bonus<0?' − ':' + ')+Math.abs(bonus):'1d20'}</small>
              <strong>{settled?total:'…'}</strong>
            </div>;
          })}</div>
          <b>{settled?contest.moved?'Empurrado '+contest.distance:'Alvo resistiu':'Disputando…'}</b>
        </div>:<div className="roll-record">
          <div className="roll-equation"><span aria-hidden="true"/><code>{showSum ? <>{kept[0].value} <em>{modifier < 0 ? "−" : "+"}</em> {Math.abs(modifier)}</> : formula}</code><span aria-hidden="true"/></div>
          {pendingManualRoll?.allowAdvantageToggle && <fieldset className="roll-modes"><legend>Modo de lançamento</legend>
            {rollModes.map(({value,label,Icon})=><button key={value} type="button" aria-pressed={chosenManualMode===value}
              onClick={()=>setChosenManualMode(value)}><Icon size={15}/>{label}{chosenManualMode===value && <Check size={14}/>}</button>)}
          </fieldset>}
          {ready ? <button className="roll-launch" type="button" onClick={launch}><Dices size={19}/> Rolar <kbd>Enter</kbd></button>
            : <div className="roll-verdict" aria-live="polite">
              {settled && !log?.deathResult && passed !== undefined && <div className="check-verdict" data-passed={passed}>
                {passed ? <Check size={20}/> : <X size={20}/>}
                {log?.hitStatus ? (passed ? 'Acertou' : 'Errou') : (passed ? 'Passou' : 'Falhou')}
              </div>}
              <span>{settled ? 'Total da rolagem' : 'Rolando…'}</span><strong>{settled ? log!.total : '· · ·'}</strong>
              {settled && log && <>
                {holdResult && decision && <div className="save-decision">
                  <button className="roll-launch" onClick={() => { rerollSaveWithInspiration(decision.tokenId); dismissRollOverlay(); }}>
                    Usar Inspiração · {points}/3
                  </button>
                  <button className="rpg-card" onClick={() => { acceptFailedSaveTarget(decision.tokenId); dismissRollOverlay(); }}>
                    Aceitar a falha
                  </button>
                </div>}
                {log.rescued!==undefined&&<p className="aid-result">{log.rescued?'Aliado de volta com 1 PV':'Vantagem no próximo teste contra a morte'}</p>}
                {log.deathResult&&<FateVerdict result={log.deathResult}/>}
                {log.isCrit && <b>{log.isAttackRoll ? 'Acerto crítico natural' : '20 natural'}</b>}{log.isFumble && log.d20Natural === 1 && <b>1 natural</b>}
                {healing?<p className="roll-healing">
                  <HeartPulse size={16}/>{healing.hp>0?'+'+healing.hp+' PV recuperados':'Sem cura efetiva'}
                  {healing.excess>0&&<span>{healing.excess} de cura excedente</span>}
                </p>:log.damageTotal !== undefined && <p>{log.damageType?.toLowerCase()==='cura' ? '+' : ''}{log.damageTotal} · {log.damageType || 'Dano'}</p>}
                {log.targetName && log.hitStatus && <p>Alvo · {maskHiddenNameForRole(log.targetName,role,campaign,log.targetTokenId)}</p>}
              </>}
            </div>}
        </div>}
        <button type="button" className="roll-close" aria-label={ready ? 'Cancelar rolagem' : 'Fechar resultado'}
          hidden={holdResult} onClick={e=>{e.stopPropagation();close?.()}}><X size={17}/></button>
      </section>
    </div>
  );
};

const rollModes = [
  {value:'normal',label:'Normal',Icon:Minus},
  {value:'advantage',label:'Vantagem',Icon:ArrowUp},
  {value:'disadvantage',label:'Desvantagem',Icon:ArrowDown},
] as const;
