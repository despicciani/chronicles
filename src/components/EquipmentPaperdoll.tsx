import { isMagical } from '../shared/weaponRules';
import React, { useId, useRef, useState } from 'react';
import { Check, Shield } from 'lucide-react';
import {
  ComputedCharacterStats,
  EQUIP_SLOT_LABELS,
  extractItemDefenseBonus,
  formatFormulaForDisplay,
  inferPaperdollArchetype,
  resolveItemEquipSlot,
} from '../shared/rulesEngine';
import {
  CampaignState,
  CardRarity,
  Character,
  EquipSlot,
  InventoryEntry,
  ItemDef,
  PaperdollArchetype,
} from '../shared/types';

const INVENTORY_DRAG_TYPE = 'application/x-chronicles-inventory-entry';

interface EquipmentPaperdollProps {
  character: Character;
  campaign: CampaignState;
  stats: ComputedCharacterStats;
  charClassName?: string;
  classPaperdollArchetype?: PaperdollArchetype;
  resolveAssetUrl: (url: string) => string;
  onToggleEquip: (invId: string) => void;
  onEquipInSlot: (invId: string, slot: EquipSlot) => void;
  canDragEquipment: boolean;
  children: (startDrag: (event: React.DragEvent, entry: InventoryEntry) => void) => React.ReactNode;
}

const ARCHETYPE_OPTIONS: Array<{
  id: PaperdollArchetype;
  label: string;
  imagePath: string;
}> = [
  {
    id: 'warrior',
    label: 'Guerreiro',
    imagePath: '/paperdoll/arsenal-warrior.png',
  },
  {
    id: 'arcane',
    label: 'Arcano',
    imagePath: '/paperdoll/arsenal-arcane.png',
  },
  {
    id: 'rogue',
    label: 'Ladino',
    imagePath: '/paperdoll/arsenal-rogue.png',
  },
];

const SOCKETS: ReadonlyArray<{ slot: EquipSlot; hint: string }> = [
  { slot: 'head', hint: 'Elmos, capuzes e coroas' },
  { slot: 'amulet', hint: 'Colares, amuletos e mantos' },
  { slot: 'armor', hint: 'Armaduras, couraças e vestes' },
  { slot: 'mainHand', hint: 'Armas e cajados' },
  { slot: 'offHand', hint: 'Escudos, grimórios e focos' },
  { slot: 'ring', hint: 'Anéis, luvas e relíquias' },
  { slot: 'boots', hint: 'Botas e grevas' },
];

// Anatomical landmarks measured as percentages of each engraving.
const LANDMARKS: Record<PaperdollArchetype, Record<EquipSlot, [number, number]>> = {
  warrior: { head: [62, 12], amulet: [62, 22], armor: [61, 31], mainHand: [34, 51], offHand: [87, 50], ring: [85, 54], boots: [45, 92] },
  arcane: { head: [50, 14], amulet: [50, 23], armor: [50, 34], mainHand: [20, 51], offHand: [81, 50], ring: [81, 55], boots: [35, 93] },
  rogue: { head: [41, 14], amulet: [47, 22], armor: [47, 34], mainHand: [17, 52], offHand: [70, 51], ring: [69, 55], boots: [26, 93] },
};

// Offset these seals to leave the face and collar visible and the ring separately operable.
const CALLOUTS: Partial<Record<EquipSlot, [number, number]>> = {
  head: [14, 12], amulet: [86, 23], ring: [85, 65],
};

const RARITY_STYLES: Record<CardRarity, { label: string; runeColor: string; stroke: string }> = {
  comum: { label: 'Comum', runeColor: '#cfb483', stroke: '#e8d2a3' },
  raro: { label: 'Raro', runeColor: '#76b8d1', stroke: '#b8e1ee' },
  epico: { label: 'Épico', runeColor: '#b79bd5', stroke: '#dfc5f1' },
  lendario: { label: 'Lendário', runeColor: '#e1af42', stroke: '#ffe19b' },
};

function inferItemRarity(item: ItemDef): CardRarity {
  if (item.rarity) return item.rarity;
  if (isMagical(item)) return 'raro';
  if (item.valueGold >= 500) return 'epico';
  if (item.valueGold >= 150) return 'raro';
  return 'comum';
}

export function renderSubtypeIcon(slot: EquipSlot, item?: ItemDef, active = false): React.ReactNode {
  const rarity = item ? inferItemRarity(item) : 'comum';
  const strokeCol = active ? RARITY_STYLES[rarity].stroke : '#c4bdad';
  const fillCol = active ? `${RARITY_STYLES[rarity].runeColor}38` : 'rgba(30, 41, 59, 0.45)';
  const lowerName = (item?.name || '').toLowerCase();

  if (slot === 'mainHand') {
    if (/arco|besta|balestra/.test(lowerName)) {
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M12 6 C25 10, 25 26, 12 30" fill="none" stroke={strokeCol} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="12" y1="6" x2="12" y2="30" stroke={strokeCol} strokeOpacity="0.6" strokeWidth="1.2" />
          <line x1="7" y1="18" x2="29" y2="18" stroke={strokeCol} strokeWidth="1.7" />
          <polygon points="29,18 24,15 25,18 24,21" fill={strokeCol} />
        </svg>
      );
    }
    if (/cajado|bast[aã]o|varinha|cetro/.test(lowerName)) {
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <line x1="10" y1="29" x2="24" y2="11" stroke={strokeCol} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="26,5 30,9 26,14 22,9" fill={fillCol} stroke={strokeCol} strokeWidth="1.7" />
          <circle cx="26" cy="9.5" r="2" fill={strokeCol} />
        </svg>
      );
    }
    if (/machado|alabarda/.test(lowerName)) {
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <line x1="10" y1="29" x2="25" y2="9" stroke={strokeCol} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M19 8 C26 7, 30 13, 27 20 C23 18, 21 15, 22 12 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    }
    if (/martelo|ma[çc]a|clava/.test(lowerName)) {
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <line x1="10" y1="29" x2="22" y2="15" stroke={strokeCol} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="18" y="6" width="12" height="8" rx="1.5" transform="rotate(38 24 10)" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" />
        </svg>
      );
    }
    if (/adaga|punhal|faca/.test(lowerName)) {
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <polygon points="27,8 22,19 17,14" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="14" y1="16" x2="21" y2="23" stroke={strokeCol} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="20" x2="10" y2="26" stroke={strokeCol} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" className="w-6 h-6">
        <path d="M28 6 L30 8 L15 23 L13 21 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.7" />
        <line x1="10" y1="18" x2="18" y2="26" stroke={strokeCol} strokeWidth="2.4" strokeLinecap="round" />
        <line x1="13" y1="23" x2="7" y2="29" stroke={strokeCol} strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    );
  }

  switch (slot) {
    case 'head':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M10 19 C10 11, 26 11, 26 19 L25 27 L18 30 L11 27 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M18 7 L18 25 M13 18 L23 18" stroke={strokeCol} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'amulet':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M11 8 C11 16, 25 16, 25 8" fill="none" stroke={strokeCol} strokeWidth="1.7" />
          <polygon points="18,14 24,21 18,29 12,21" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="18" cy="21" r="2.1" fill={strokeCol} />
        </svg>
      );
    case 'armor':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M10 8 L15 6 L18 10 L21 6 L26 8 L30 14 L25 18 L24 30 L18 32 L12 30 L11 18 L6 14 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M18 11 L18 28 M13 17 L23 17" stroke={strokeCol} strokeOpacity="0.7" strokeWidth="1.3" />
        </svg>
      );
    case 'offHand':
      if (/grim[oó]rio|livro|tomo|orbe|foco/.test(lowerName)) {
        return (
          <svg viewBox="0 0 36 36" className="w-6 h-6">
            <rect x="9" y="7" width="18" height="22" rx="2" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" />
            <line x1="13" y1="7" x2="13" y2="29" stroke={strokeCol} strokeWidth="1.4" />
            <polygon points="20,13 23,18 20,23 17,18" fill={strokeCol} />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M8 7 L28 7 L27 20 C26 26, 18 31, 18 31 C18 31, 10 26, 9 20 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="18" y1="10" x2="18" y2="27" stroke={strokeCol} strokeWidth="1.5" />
          <line x1="12" y1="16" x2="24" y2="16" stroke={strokeCol} strokeWidth="1.5" />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <circle cx="18" cy="21" r="8" fill="none" stroke={strokeCol} strokeWidth="2.2" />
          <polygon points="18,6 23,11 18,15 13,11" fill={fillCol} stroke={strokeCol} strokeWidth="1.6" />
        </svg>
      );
    case 'boots':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6">
          <path d="M12 7 L20 7 L20 22 L28 25 L28 30 L10 30 L10 24 L12 21 Z" fill={fillCol} stroke={strokeCol} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
  }
}

export const EquipmentPaperdoll: React.FC<EquipmentPaperdollProps> = ({
  character,
  campaign,
  stats,
  charClassName,
  classPaperdollArchetype,
  resolveAssetUrl,
  onToggleEquip,
  onEquipInSlot,
  canDragEquipment,
  children,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot>('mainHand');
  const [drag, setDrag] = useState<{ entryId: string; slot: EquipSlot; over: boolean } | null>(null);
  const inspector = useRef<HTMLElement>(null);
  const inspectorId = useId();
  const pickerId = useId();
  const activeArchetype = classPaperdollArchetype || inferPaperdollArchetype(charClassName);
  const archetypeInfo = ARCHETYPE_OPTIONS.find((a) => a.id === activeArchetype) || ARCHETYPE_OPTIONS[0];
  const landmarks = LANDMARKS[archetypeInfo.id];
  const choices = new Map<EquipSlot, { inv: InventoryEntry; item: ItemDef }[]>();
  const equipped = new Map<EquipSlot, ItemDef>();
  const definitions = new Map(campaign.compendium.items.map(item => [item.id, item]));

  for (const inv of character.inventory) {
    const item = definitions.get(inv.itemId);
    if (!item || item.type==='Carta' || item.type==='Consumível') continue;
    const slot = inv.equippedSlot || resolveItemEquipSlot(item);
    if (!slot) continue;
    const entries = choices.get(slot) || [];
    entries.push({ inv, item });
    choices.set(slot, entries);
    if (inv.equipped && !equipped.has(slot)) equipped.set(slot, item);
  }

  const draggedEntry = drag && choices.get(drag.slot)?.find(({inv}) => inv.id === drag.entryId);
  const dragActive = Boolean(canDragEquipment && draggedEntry);
  React.useEffect(() => {
    if (!dragActive) {
      setDrag(null);
      return;
    }
    const finish = () => setDrag(null);
    window.addEventListener('dragend', finish);
    window.addEventListener('drop', finish);
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('dragend', finish);
      window.removeEventListener('drop', finish);
      window.removeEventListener('blur', finish);
    };
  }, [dragActive]);

  const entries = choices.get(selectedSlot) || [];
  const current = entries.find(entry => entry.inv.equipped);
  const item = current?.item;
  const slotName = EQUIP_SLOT_LABELS[selectedSlot];
  const rarity = item && RARITY_STYLES[inferItemRarity(item)];
  const defense = item ? extractItemDefenseBonus(item) +
    (item.modifiers || []).reduce((total, mod) => total + (mod.target === 'defense' ? mod.value : 0), 0) : 0;

  function startItemDrag(event: React.DragEvent, entry: InventoryEntry) {
    const definition = definitions.get(entry.itemId);
    if (!canDragEquipment || !definition || definition.type === 'Consumível' || definition.type === 'Carta') {
      event.preventDefault();
      return;
    }
    const slot = entry.equippedSlot || resolveItemEquipSlot(definition);
    if (!slot) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(INVENTORY_DRAG_TYPE, entry.id);
    setDrag({ entryId: entry.id, slot, over: false });
  }

  function allowDrop(event: React.DragEvent, slot: EquipSlot) {
    if (!dragActive || drag?.slot !== slot || !event.dataTransfer.types.includes(INVENTORY_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (!drag.over) setDrag({ ...drag, over: true });
  }

  function dropItem(event: React.DragEvent, slot: EquipSlot) {
    if (!drag) return;
    setDrag(null);
    if (!dragActive || drag.slot !== slot || event.dataTransfer.getData(INVENTORY_DRAG_TYPE) !== drag.entryId) return;
    event.preventDefault();
    if (draggedEntry && !draggedEntry.inv.equipped) onEquipInSlot(drag.entryId, slot);
    setSelectedSlot(slot);
  }

  function selectSlot(slot: EquipSlot) {
    setSelectedSlot(slot);
    if (window.matchMedia('(max-width: 650px)').matches) {
      inspector.current?.scrollIntoView({ block: 'nearest' });
    }
  }

  function slotEmblem(slot: EquipSlot) {
    const gear = equipped.get(slot);
    return <>
      {renderSubtypeIcon(slot, gear, Boolean(gear))}
      {gear?.imageUrl && <img key={gear.imageUrl} className="socket-illustration" src={resolveAssetUrl(gear.imageUrl)}
        alt="" onError={event => { event.currentTarget.hidden = true; }} />}
    </>;
  }

  return (
    <section className="armory">
      <header className="armory-heading">
        <h3>Equipamento</h3>
        <span title={stats.defenseBreakdown.join(' • ')}><Shield size={15} /> Defesa {stats.defense}</span>
      </header>
      <div className="armory-layout">
        <figure className="armory-portrait">
          <div className="armory-diagram" data-dragging={dragActive} role="group" aria-label="Encaixes na silhueta">
            <img className="armory-silhouette" src={archetypeInfo.imagePath} width={512} height={1024} alt={'Silhueta do arquétipo ' + archetypeInfo.label} draggable={false} />
            <svg className="socket-leader" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {SOCKETS.map(({ slot }) => {
                const seal = CALLOUTS[slot];
                if (!seal) return null;
                const [x, y] = landmarks[slot];
                return <g key={slot}>
                  <line x1={x} y1={y} x2={seal[0]} y2={seal[1]} vectorEffect="non-scaling-stroke" />
                  <circle cx={x} cy={y} r="0.7" />
                </g>;
              })}
            </svg>
            {SOCKETS.map(({ slot }) => {
              const [x, y] = CALLOUTS[slot] || landmarks[slot];
              const gear = equipped.get(slot);
              const label = EQUIP_SLOT_LABELS[slot] + ' — ' + (gear?.name || 'vazio');
              return <button key={slot} type="button" className="body-socket" data-slot={slot}
                data-drop-target={dragActive && drag?.slot === slot} data-drop-over={dragActive && drag?.slot === slot && drag.over}
                onDragOver={event => allowDrop(event, slot)}
                onDragLeave={event => {
                  if (drag?.slot === slot && drag.over && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDrag({ ...drag, over: false });
                  }
                }}
                onDrop={event => dropItem(event, slot)}
                data-equipped={Boolean(gear)} aria-pressed={selectedSlot === slot}
                aria-controls={inspectorId} aria-label={label} title={label} onClick={() => selectSlot(slot)}
                style={{ left: x + '%', top: y + '%' }}>
                {slotEmblem(slot)}
                {gear && <Check className="socket-check" size={12} aria-hidden="true" />}
              </button>;
            })}
          </div>
          <figcaption><strong>{charClassName || archetypeInfo.label}</strong><span>{equipped.size}/{SOCKETS.length} equipados</span></figcaption>
        </figure>
        <div className="armory-ledger">
          <section className="armory-pack" aria-label="Itens do inventário">
            <header><h4>Mochila</h4>{canDragEquipment && character.inventory.length > 0 &&
              <span>{dragActive && drag ? 'Solte em ' + EQUIP_SLOT_LABELS[drag.slot] : 'Arraste uma peça até o encaixe iluminado.'}</span>}</header>
            {character.inventory.length > 0 ? children(startItemDrag) : <p>A mochila está vazia.</p>}
          </section>
          <section className="armory-inspector" id={inspectorId} ref={inspector} aria-label={slotName}>
            <h4>{slotName}</h4>
            {item && rarity ? <>
              <div className="inspected-name"><strong>{item.name}</strong><span style={{color: rarity.stroke}}>{rarity.label}</span></div>
              {item.description && <p>{item.description}</p>}
              <div className="inspected-stats">
                {defense !== 0 && <span>Defesa {defense > 0 ? '+' : ''}{defense}</span>}
                {item.attackFormula && <span>Ataque {item.attackFormula}</span>}
                {item.damageFormula && <span>Dano {formatFormulaForDisplay(item.damageFormula, stats, character)} {item.damageType}</span>}
                {item.range && <span>Alcance {item.range}</span>}
                {item.modifiers?.map((mod, index) => <span key={index}>{mod.label || mod.target} {mod.value >= 0 ? '+' : ''}{mod.value} {mod.diceBonus}</span>)}
              </div>
            </> : <p>{SOCKETS.find(({slot}) => slot === selectedSlot)?.hint}</p>}
            {entries.length > 0 ? <div className="armory-picker">
              <label htmlFor={pickerId}>Equipar em {slotName}</label>
              <select disabled={!canDragEquipment} className="rpg-input" id={pickerId} value={current?.inv.id || ''} onChange={event => {
                const next = event.target.value || current?.inv.id;
                if (next) onToggleEquip(next);
              }}>
                <option value="">Sem equipamento</option>
                {entries.map(({ inv, item: choice }) => <option key={inv.id} value={inv.id}>{choice.name}</option>)}
              </select>
              {current && <button disabled={!canDragEquipment} type="button" className="rpg-btn-secondary" onClick={() => onToggleEquip(current.inv.id)}
                aria-label={'Desequipar ' + current.item.name}>Desequipar</button>}
            </div> : <p className="armory-empty">Nenhum item compatível no inventário.</p>}
          </section>
          <div className="armory-register" role="group" aria-label="Equipamento por encaixe">
            {SOCKETS.map(({ slot }) => <button key={slot} type="button" aria-pressed={selectedSlot === slot}
              aria-controls={inspectorId} onClick={() => selectSlot(slot)}>
              <span className="register-icon" aria-hidden="true">{renderSubtypeIcon(slot, equipped.get(slot), equipped.has(slot))}</span>
              <span><strong>{EQUIP_SLOT_LABELS[slot]}</strong><small>{equipped.get(slot)?.name || 'Vazio'}</small></span>
            </button>)}
          </div>
        </div>
      </div>
    </section>
  );
};
