import {
  Activity, Axe, Ban, BookOpen, CircleDot, Crosshair, Diamond, DoorOpen, Droplets,
  Eye, EyeOff, Feather, Flame, Footprints, Hand, HeartPulse, Link, AudioLines, Moon, Music,
  Orbit, PawPrint, Shield, Skull, Snowflake, Sparkles, Star, Sun, Sword, Target,
  Tornado, Wand2, Waves, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import type { AbilityDef, ProjectileVfxKind } from '../shared/types';
import { detectProjectileKind } from '../utils/projectileKind';
import { searchText } from '../utils/searchText';

type IconAbility = Pick<AbilityDef, 'name'> & Partial<AbilityDef>;
type Mark = readonly [LucideIcon, string];

const effects: Record<ProjectileVfxKind, Mark> = {
  arrow: [Target, '#d2b083'], fireball: [Flame, '#ec9c6e'], lightning: [Zap, '#e5c777'],
  frost: [Snowflake, '#a5d5e8'], arcane: [Wand2, '#c9b8db'], heal: [HeartPulse, '#a0ceb2'],
  curse: [Moon, '#c1a2cf'], blessing: [Star, '#ddc48f'], slash: [Sword, '#dfba93'],
  radiant: [Sun, '#e5ca86'], necrotic: [Skull, '#b6a8c7'], poison: [Droplets, '#b2c58b'],
  blood: [Droplets, '#dc9991'], thunder: [Waves, '#b1b5dc'],
};

const catalogue: ReadonlyArray<readonly [string, string, Mark]> = [
  ['sword', 'Espada', effects.slash], ['axe', 'Machado', [Axe, '#e0af89']],
  ['aim', 'Mira', effects.arrow], ['shield', 'Escudo', [Shield, '#abcbdd']],
  ['wind', 'Vento', [Wind, '#9ed2bc']], ['cry', 'Brado', [AudioLines, '#e4ba83']],
  ['fire', 'Fogo', effects.fireball], ['ice', 'Gelo', effects.frost],
  ['bolt', 'Raio', effects.lightning], ['wave', 'Trovão', effects.thunder],
  ['arcana', 'Magia', effects.arcane], ['sun', 'Luz', effects.radiant],
  ['curse', 'Maldição', effects.curse], ['blessing', 'Bênção', effects.blessing],
  ['death', 'Morte', effects.necrotic], ['heal', 'Cura', effects.heal],
  ['flight', 'Voo', [Feather, '#b6d3dc']], ['step', 'Movimento', [Footprints, '#b8ced6']],
  ['stealth', 'Furtividade', [EyeOff, '#bcaecf']], ['bind', 'Grilhão', [Link, '#abb8c8']],
  ['beast', 'Fera', [PawPrint, '#d6a28b']], ['song', 'Melodia', [Music, '#c8b2d8']],
  ['portal', 'Portal', [DoorOpen, '#b1c4dd']], ['book', 'Saber', [BookOpen, '#bfb29d']],
];

// Recognizable techniques can share a damage type (a war cry and Second Wind both heal).
const signatures: ReadonlyArray<readonly [RegExp, Mark]> = [
  [/segundo folego|second wind/, [Wind, '#9ed2bc']],
  [/ataque poderoso|golpe brutal|power attack/, [Axe, '#e0af89']],
  [/grito de guerra|brado|rugido/, [AudioLines, '#e4ba83']],
  [/visao no escuro|penumbra/, [Eye, '#baaeda']],
  [/rajada mistica/, [Wand2, '#c5a2dd']],
  [/ataque furtivo|invisib|invisivel|furtividade/, [EyeOff, '#bcaecf']],
  [/contramagia|contramagica|counterspell/, [Ban, '#c9aadd']],
  [/revivificar|ressurrei/, [Activity, '#e2ce9a']],
  [/marca do cacador/, [Crosshair, '#bfcd96']],
  [/imobiliz|paralis|agarrar/, [Link, '#abb8c8']],
  [/mis(seis|sil)|dardos? magicos?/, [Target, '#c7b2e2']],
  [/maos flamejantes/, [Hand, '#eda57e']],
  [/velocidade|passo nebuloso|passo trovejante/, [Footprints, '#b8ced6']],
  [/voar|voo|levitacao/, [Feather, '#b6d3dc']],
  [/furia|frenesi/, [PawPrint, '#d6a28b']],
  [/inspiracao|cancao|melodia/, [Music, '#c8b2d8']],
];

function abilityMark(ab: IconAbility): Mark {
  const title = searchText(ab.name);
  const signature = signatures.find(([pattern]) => pattern.test(title));
  if (signature) return signature[1];
  if (ab.isTeleport) return [DoorOpen, '#b1c4dd'];
  if (ab.isDomainExpansion) return [Orbit, '#c4acd6'];
  if (ab.arcaneShieldReaction || /escudo|barreira|protecao/.test(title)) return [Shield, '#abcbdd'];
  if (ab.vfxKind) return effects[ab.vfxKind];
  const kind = detectProjectileKind({ title, damageType: ab.damageType, applyConditionId: ab.applyConditionId, range: ab.range });
  if (kind !== 'arcane') return effects[kind];
  if (ab.isUltimate) return [Tornado, '#dfbb80'];
  if (ab.actionType === 'Passiva') return [BookOpen, '#bfb29d'];
  if (ab.aoeShape) return [CircleDot, '#bba9d2'];
  if (ab.attackFormula) return [Sparkles, '#c4b1db'];
  return [Diamond, '#baadc8'];
}

export function AbilityIcon({ ability, resolveAssetUrl, fallbackImage, size = 17 }: {
  ability: IconAbility;
  resolveAssetUrl?: (url: string) => string;
  fallbackImage?: string;
  size?: number;
}) {
  const image = ability.imageUrl || fallbackImage;
  const chosen = catalogue.find(([id]) => id === ability.iconId);
  if (!chosen && image && resolveAssetUrl) {
    return <img alt="" src={resolveAssetUrl(image)} width={size} height={size}
      className="shrink-0 rounded object-cover" style={{ width: size, height: size }} />;
  }
  const [Icon, color] = chosen?.[2] || abilityMark(ability);
  return <Icon aria-hidden="true" size={size} strokeWidth={1.8} style={{ color }} className="shrink-0" />;
}

export function AbilityIconPicker({ ability, onChange }: {
  ability: IconAbility; onChange: (id?: string) => void;
}) {
  const selected = catalogue.find(([id]) => id === ability.iconId);
  return <details className="rpg-card rounded-lg p-2 text-xs">
    <summary className="cursor-pointer"><span className="inline-flex items-center gap-2 align-middle">
      <AbilityIcon ability={ability} /> Ícone · {selected?.[1] || 'Automático'}</span></summary>
    <div className="mt-2 grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(6rem, 1fr))' }}>
      {[[ '', 'Automático' ], ...catalogue.map(([id, label]) => [id, label])].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={id === (selected?.[0] || '')}
          className="rpg-card flex items-center gap-1.5 rounded px-2 py-1 text-left aria-pressed:border-amber-400 aria-pressed:text-amber-200"
          onClick={() => onChange(id || undefined)}>
          <AbilityIcon ability={{ ...ability, iconId: id }} />{label}
        </button>)}
    </div>
  </details>;
}
