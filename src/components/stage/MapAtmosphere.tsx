import React from 'react';
import type { TacticalMap } from '../../shared/types';

export function getAtmosphericTintStyle(
  timeOfDay: TacticalMap['timeOfDay']
): { background: string; mixBlendMode: React.CSSProperties['mixBlendMode'] } | null {
  switch (timeOfDay) {
    case 'dawn':
      return {
        background:
          'linear-gradient(180deg, rgba(244, 143, 177, 0.16) 0%, rgba(245, 158, 11, 0.2) 58%, rgba(58, 32, 68, 0.24) 100%)',
        mixBlendMode: 'soft-light',
      };
    case 'dusk':
      return {
        background:
          'linear-gradient(180deg, rgba(217, 119, 6, 0.24) 0%, rgba(124, 45, 18, 0.28) 100%)',
        mixBlendMode: 'multiply',
      };
    case 'night':
      return {
        background:
          'linear-gradient(180deg, rgba(12, 20, 56, 0.46) 0%, rgba(5, 10, 30, 0.56) 100%)',
        mixBlendMode: 'multiply',
      };
    case 'bloodmoon':
      return {
        background:
          'radial-gradient(circle at 50% 20%, rgba(220, 38, 38, 0.24) 0%, rgba(127, 29, 29, 0.42) 55%, rgba(28, 5, 10, 0.62) 100%)',
        mixBlendMode: 'multiply',
      };
    case 'toxic':
      return {
        background:
          'radial-gradient(circle at 50% 60%, rgba(16, 185, 129, 0.16) 0%, rgba(6, 78, 59, 0.36) 55%, rgba(6, 26, 20, 0.54) 100%)',
        mixBlendMode: 'multiply',
      };
    default:
      return null;
  }
}

export const PRESET_GRADIENTS: Record<TacticalMap['themePreset'], string> = {
  crypt: 'radial-gradient(ellipse at 48% 45%, #33383a 0%, #181f22 58%, #090b0c 100%)',
  tavern: 'radial-gradient(circle at 32% 35%, #653819 0%, #3d200d 55%, #1c0e06 100%)',
  forest: 'radial-gradient(circle at 48% 42%, #1f422b 0%, #112819 55%, #07130c 100%)',
  desert: 'radial-gradient(circle at 60% 30%, #9b6f3f 0%, #634321 55%, #301e0e 100%)',
  castle: 'radial-gradient(circle at 50% 30%, #41495c 0%, #262c38 60%, #141820 100%)',
  void: 'radial-gradient(circle at 50% 50%, #32126e 0%, #170a38 55%, #070314 100%)',
  volcano: 'radial-gradient(circle at 50% 48%, #3a1712 0%, #1d0c0a 56%, #0b0404 100%)',
  glacier: 'radial-gradient(circle at 45% 35%, #2b5876 0%, #17354b 56%, #0a1926 100%)',
  swamp: 'radial-gradient(circle at 52% 48%, #213626 0%, #132118 56%, #080f0b 100%)',
  arena: 'radial-gradient(circle at 50% 50%, #7d5b37 0%, #4f371f 58%, #24170c 100%)',
  abyss: 'radial-gradient(circle at 50% 46%, #3a0b15 0%, #1a060b 56%, #080204 100%)',
  city: 'radial-gradient(circle at 46% 38%, #373c48 0%, #22262f 58%, #101319 100%)',
  ocean: 'radial-gradient(circle at 50% 50%, #154d63 0%, #0d2f40 58%, #061824 100%)',
  sanctuary: 'radial-gradient(circle at 50% 32%, #4a4337 0%, #2c2721 56%, #141210 100%)',
};

// A small cached tile keeps grain independent of the full map resolution.
const grain = 'url("data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".065" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="2" intercept="-.5"/><feFuncG type="linear" slope="2" intercept="-.5"/><feFuncB type="linear" slope="2" intercept="-.5"/><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><rect width="100%" height="100%" filter="url(#f)"/></svg>'
) + '")';

const Seal = React.memo(function Seal({size}:{size:number}) {
  return <svg className="absolute pointer-events-none" style={{left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:size,height:size}}
    viewBox="-160 -160 320 320" fill="none" stroke="#ddb66b" opacity=".36" aria-hidden="true">
    <circle r="147" strokeWidth=".6"/><circle r="141" strokeWidth="2" strokeDasharray="1.3 7.929"/>
    <circle r="132"/><circle r="110" strokeWidth=".6"/>
    {Array.from({length:8},(_,i)=><g key={i} transform={'rotate('+i*45+')'}>
      <path d="M0 -121L6 -112 0 -102 -6 -112Z M0 -97L14 -32 0 -14 -14 -32Z M0 -97V-14"/>
      <path d="M0 -97L14 -32 0 -14Z" fill="#ddbe80" fillOpacity=".18"/>
      <path d="M7 -107 Q37 -83 47 -114 Q50 -122 54 -129 M10 -101 Q28 -91 33 -95" strokeWidth=".7"/>
      <path d="M-4 -132L0 -145 4 -132Z" fill="#e9c783"/>
    </g>)}
    <circle r="14"/><circle r="9"/><path d="M0 -8L5 0 0 8 -5 0Z" fill="#dfb063"/>
  </svg>;
});

export const BiomeFloorOverlay: React.FC<{
  preset: TacticalMap['themePreset'];
  cellPx: number;
}> = ({ preset, cellPx }) => {
  const s = Math.max(24, cellPx);
  const ambientLights: Array<{ x: string; y: string; color: string; size?: string }> =
    preset === 'crypt' || preset === 'castle'
      ? [
          { x: '16%', y: '18%', color: 'rgba(245, 158, 11, 0.26)' },
          { x: '84%', y: '18%', color: 'rgba(245, 158, 11, 0.26)' },
          { x: '16%', y: '82%', color: 'rgba(234, 88, 12, 0.22)' },
          { x: '84%', y: '82%', color: 'rgba(234, 88, 12, 0.22)' },
        ]
      : preset === 'tavern'
        ? [
            { x: '22%', y: '25%', color: 'rgba(251, 146, 60, 0.34)', size: 'w-80 h-80' },
            { x: '78%', y: '72%', color: 'rgba(245, 158, 11, 0.26)', size: 'w-72 h-72' },
            { x: '50%', y: '14%', color: 'rgba(253, 186, 116, 0.18)' },
          ]
        : preset === 'forest'
          ? [
              { x: '32%', y: '28%', color: 'rgba(134, 239, 172, 0.14)', size: 'w-96 h-96' },
              { x: '70%', y: '64%', color: 'rgba(187, 247, 208, 0.1)', size: 'w-80 h-80' },
            ]
          : preset === 'volcano'
            ? [
                { x: '24%', y: '26%', color: 'rgba(249, 115, 22, 0.32)', size: 'w-80 h-80' },
                { x: '76%', y: '74%', color: 'rgba(239, 68, 68, 0.3)', size: 'w-80 h-80' },
                { x: '50%', y: '50%', color: 'rgba(251, 146, 60, 0.18)', size: 'w-96 h-96' },
              ]
            : preset === 'glacier'
              ? [
                  { x: '28%', y: '24%', color: 'rgba(125, 211, 252, 0.22)', size: 'w-96 h-96' },
                  { x: '74%', y: '76%', color: 'rgba(186, 230, 253, 0.18)', size: 'w-80 h-80' },
                ]
              : preset === 'swamp'
                ? [
                    { x: '20%', y: '34%', color: 'rgba(74, 222, 128, 0.18)' },
                    { x: '78%', y: '28%', color: 'rgba(45, 212, 191, 0.16)' },
                    { x: '62%', y: '78%', color: 'rgba(163, 230, 53, 0.15)' },
                  ]
                : preset === 'arena'
                  ? [
                      { x: '12%', y: '14%', color: 'rgba(251, 146, 60, 0.28)' },
                      { x: '88%', y: '14%', color: 'rgba(251, 146, 60, 0.28)' },
                      { x: '12%', y: '86%', color: 'rgba(245, 158, 11, 0.24)' },
                      { x: '88%', y: '86%', color: 'rgba(245, 158, 11, 0.24)' },
                    ]
                  : preset === 'abyss'
                    ? [
                        { x: '50%', y: '50%', color: 'rgba(220, 38, 38, 0.26)', size: 'w-96 h-96' },
                        { x: '18%', y: '80%', color: 'rgba(153, 27, 27, 0.28)' },
                        { x: '82%', y: '20%', color: 'rgba(185, 28, 28, 0.26)' },
                      ]
                    : preset === 'city'
                      ? [
                          { x: '20%', y: '22%', color: 'rgba(251, 191, 36, 0.22)' },
                          { x: '80%', y: '22%', color: 'rgba(251, 191, 36, 0.22)' },
                          { x: '20%', y: '78%', color: 'rgba(245, 158, 11, 0.2)' },
                          { x: '80%', y: '78%', color: 'rgba(245, 158, 11, 0.2)' },
                        ]
                      : preset === 'sanctuary'
                        ? [
                            { x: '50%', y: '22%', color: 'rgba(253, 224, 71, 0.24)', size: 'w-96 h-96' },
                            { x: '50%', y: '50%', color: 'rgba(254, 240, 138, 0.16)', size: 'w-80 h-80' },
                          ]
                        : preset === 'void'
                          ? [
                              { x: '35%', y: '35%', color: 'rgba(168, 85, 247, 0.22)', size: 'w-96 h-96' },
                              { x: '70%', y: '68%', color: 'rgba(56, 189, 248, 0.16)', size: 'w-80 h-80' },
                            ]
                          : [];

  return (
    <>
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-65">
        <defs>
          <pattern
            id={`floor-pat-${preset}`}
            width={s * 3}
            height={s * 3}
            patternUnits="userSpaceOnUse"
          >
            {/* 1. CRYPT: Weathered tomb flagstones, deep mortar cracks, moss & ancient scuffs */}
            {preset === 'crypt' && (
              <>
                <rect x="1" y="1" width={s * 1.48} height={s * 1.48} fill="rgba(255,255,255,0.035)" stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" />
                <rect x={s * 1.52} y="1" width={s * 1.46} height={s * 0.98} fill="rgba(0,0,0,0.16)" stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" />
                <rect x={s * 1.52} y={s * 1.02} width={s * 1.46} height={s * 1.96} fill="rgba(255,255,255,0.025)" stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" />
                <rect x="1" y={s * 1.52} width={s * 1.48} height={s * 1.46} fill="rgba(0,0,0,0.12)" stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" />
                <path d={`M ${s * 0.2} ${s * 0.4} L ${s * 0.65} ${s * 0.68} L ${s * 0.85} ${s * 1.15}`} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.2" />
                <path d={`M ${s * 2.1} ${s * 1.6} L ${s * 2.45} ${s * 2.1} L ${s * 2.8} ${s * 2.25}`} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="1" />
                <ellipse cx={s * 1.45} cy={s * 1.5} rx={s * 0.22} ry={s * 0.14} fill="rgba(34,197,94,0.09)" />
                <circle cx={s * 0.35} cy={s * 2.3} r={s * 0.08} fill="rgba(148,163,184,0.12)" />
              </>
            )}

            {/* 2. TAVERN: Staggered oak planks, wood grain ripples & hammered iron nails */}
            {preset === 'tavern' && (
              <>
                {[0, 0.5, 1, 1.5, 2, 2.5].map((row, idx) => (
                  <g key={row}>
                    <rect
                      x="0"
                      y={s * row}
                      width={s * 3}
                      height={s * 0.5}
                      fill={idx % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,195,120,0.05)'}
                      stroke="rgba(18,8,2,0.72)"
                      strokeWidth="1.2"
                    />
                    <path
                      d={`M 0 ${s * (row + 0.24)} Q ${s * 0.9} ${s * (row + 0.14)}, ${s * 1.8} ${s * (row + 0.28)} T ${s * 3} ${s * (row + 0.22)}`}
                      fill="none"
                      stroke="rgba(255,210,150,0.07)"
                      strokeWidth="0.9"
                    />
                    <line
                      x1={s * ((idx * 1.15 + 0.65) % 2.8)}
                      y1={s * row}
                      x2={s * ((idx * 1.15 + 0.65) % 2.8)}
                      y2={s * (row + 0.5)}
                      stroke="rgba(16,6,1,0.82)"
                      strokeWidth="1.4"
                    />
                    <circle cx={s * ((idx * 1.15 + 0.56) % 2.8)} cy={s * (row + 0.15)} r="1.4" fill="rgba(12,6,2,0.8)" />
                    <circle cx={s * ((idx * 1.15 + 0.56) % 2.8)} cy={s * (row + 0.35)} r="1.4" fill="rgba(12,6,2,0.8)" />
                  </g>
                ))}
              </>
            )}

            {/* 3. FOREST: Layered mossy turf, grass blades, pebbles, fallen leaves & gnarled roots */}
            {preset === 'forest' && (
              <>
                <circle cx={s * 0.7} cy={s * 0.65} r={s * 0.52} fill="rgba(34,197,94,0.08)" />
                <circle cx={s * 2.2} cy={s * 1.85} r={s * 0.68} fill="rgba(0,0,0,0.18)" />
                <circle cx={s * 1.35} cy={s * 2.4} r={s * 0.44} fill="rgba(74,222,128,0.06)" />
                {/* Organic grass tufts */}
                <path d={`M ${s * 0.4} ${s * 0.9} L ${s * 0.34} ${s * 0.68} M ${s * 0.44} ${s * 0.9} L ${s * 0.46} ${s * 0.64} M ${s * 0.48} ${s * 0.9} L ${s * 0.56} ${s * 0.72}`} stroke="rgba(134,239,172,0.22)" strokeWidth="1.1" strokeLinecap="round" />
                <path d={`M ${s * 2.3} ${s * 0.75} L ${s * 2.24} ${s * 0.55} M ${s * 2.35} ${s * 0.75} L ${s * 2.38} ${s * 0.52} M ${s * 2.4} ${s * 0.75} L ${s * 2.48} ${s * 0.58}`} stroke="rgba(74,222,128,0.2)" strokeWidth="1.1" strokeLinecap="round" />
                <path d={`M ${s * 1.1} ${s * 2.15} L ${s * 1.04} ${s * 1.95} M ${s * 1.15} ${s * 2.15} L ${s * 1.18} ${s * 1.92}`} stroke="rgba(134,239,172,0.18)" strokeWidth="1" strokeLinecap="round" />
                {/* Fallen autumn/gold leaves & forest stones */}
                <ellipse cx={s * 1.65} cy={s * 0.95} rx="4" ry="2.2" transform={`rotate(28 ${s * 1.65} ${s * 0.95})`} fill="rgba(217,119,6,0.28)" />
                <ellipse cx={s * 0.85} cy={s * 1.72} rx="3.5" ry="2" transform={`rotate(-36 ${s * 0.85} ${s * 1.72})`} fill="rgba(180,83,9,0.25)" />
                <ellipse cx={s * 2.55} cy={s * 2.45} rx={s * 0.14} ry={s * 0.09} fill="rgba(148,163,184,0.16)" stroke="rgba(0,0,0,0.35)" strokeWidth="0.9" />
                <path d={`M 0 ${s * 1.4} Q ${s * 0.6} ${s * 1.25}, ${s * 1.15} ${s * 1.55}`} fill="none" stroke="rgba(69,39,18,0.45)" strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}

            {/* 4. DESERT: Sculpted wind-carved sand dunes, sandstone pebbles & dry earth cracks */}
            {preset === 'desert' && (
              <>
                {[0.45, 1.2, 1.95, 2.7].map((ry, i) => (
                  <g key={ry}>
                    <path
                      d={`M 0 ${s * ry} Q ${s * 0.75} ${s * (ry - 0.24)}, ${s * 1.5} ${s * ry} T ${s * 3} ${s * ry}`}
                      fill="none"
                      stroke={i % 2 === 0 ? 'rgba(254,240,199,0.2)' : 'rgba(69,36,12,0.26)'}
                      strokeWidth={i % 2 === 0 ? '2' : '2.6'}
                    />
                  </g>
                ))}
                <circle cx={s * 0.62} cy={s * 0.82} r="2.2" fill="rgba(92,52,20,0.38)" />
                <circle cx={s * 2.15} cy={s * 1.62} r="3" fill="rgba(64,34,12,0.32)" />
                <circle cx={s * 1.38} cy={s * 2.45} r="1.8" fill="rgba(254,243,199,0.25)" />
                <path d={`M ${s * 2.1} ${s * 0.6} L ${s * 2.42} ${s * 0.72} L ${s * 2.3} ${s * 0.98}`} fill="none" stroke="rgba(54,28,10,0.32)" strokeWidth="1" />
              </>
            )}

            {/* 5. CASTLE: Honed royal stone checkerboard with beveled edges & gold filigree studs */}
            {preset === 'castle' && (
              <>
                {[0, 1, 2].map((gx) =>
                  [0, 1, 2].map((gy) => (
                    <rect
                      key={`${gx}-${gy}`}
                      x={gx * s + 1}
                      y={gy * s + 1}
                      width={s - 2}
                      height={s - 2}
                      fill={(gx + gy) % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.18)'}
                      stroke="rgba(12,15,24,0.62)"
                      strokeWidth="1.4"
                    />
                  ))
                )}
                <polygon
                  points={`${s * 1.5},${s * 1.32} ${s * 1.68},${s * 1.5} ${s * 1.5},${s * 1.68} ${s * 1.32},${s * 1.5}`}
                  fill="rgba(212,173,92,0.16)"
                  stroke="rgba(212,173,92,0.28)"
                  strokeWidth="0.9"
                />
              </>
            )}

            {/* 6. VOID / ASTRAL: Connected starlight constellations, cosmic dust & orbital rings */}
            {preset === 'void' && (
              <>
                <circle cx={s * 1.5} cy={s * 1.5} r={s * 1.15} fill="none" stroke="rgba(167,139,250,0.18)" strokeWidth="1" strokeDasharray="6 6" />
                <polyline
                  points={`${s * 0.4},${s * 0.5} ${s * 1.25},${s * 0.85} ${s * 2.2},${s * 0.45} ${s * 2.55},${s * 1.6} ${s * 1.4},${s * 2.4}`}
                  fill="none"
                  stroke="rgba(196,181,253,0.2)"
                  strokeWidth="0.9"
                />
                {[
                  [0.4, 0.5, 2.2],
                  [1.25, 0.85, 1.8],
                  [2.2, 0.45, 2.5],
                  [2.55, 1.6, 1.6],
                  [1.4, 2.4, 2.1],
                  [0.65, 2.15, 1.3],
                  [2.1, 2.65, 1.4],
                ].map(([sx, sy, r], idx) => (
                  <circle key={idx} cx={s * sx} cy={s * sy} r={r} fill="rgba(233,213,255,0.65)" />
                ))}
              </>
            )}

            {/* 7. VOLCANO / MAGMA (NEW!): Fractured obsidian basalt plates + glowing lava fissures */}
            {preset === 'volcano' && (
              <>
                <polygon
                  points={`0,0 ${s * 1.4},${s * 0.2} ${s * 1.1},${s * 1.55} 0,${s * 1.3}`}
                  fill="rgba(12,10,12,0.52)"
                  stroke="rgba(249,115,22,0.55)"
                  strokeWidth="1.8"
                />
                <polygon
                  points={`${s * 1.4},${s * 0.2} ${s * 3},0 ${s * 3},${s * 1.4} ${s * 1.7},${s * 1.65} ${s * 1.1},${s * 1.55}`}
                  fill="rgba(20,12,12,0.42)"
                  stroke="rgba(239,68,68,0.52)"
                  strokeWidth="1.8"
                />
                <polygon
                  points={`0,${s * 1.3} ${s * 1.1},${s * 1.55} ${s * 1.5},${s * 3} 0,${s * 3}`}
                  fill="rgba(15,10,10,0.48)"
                  stroke="rgba(251,146,60,0.48)"
                  strokeWidth="1.6"
                />
                <polygon
                  points={`${s * 1.1},${s * 1.55} ${s * 1.7},${s * 1.65} ${s * 3},${s * 1.4} ${s * 3},${s * 3} ${s * 1.5},${s * 3}`}
                  fill="rgba(18,9,9,0.54)"
                  stroke="rgba(253,186,116,0.42)"
                  strokeWidth="1.6"
                />
                {/* Molten bright core crack highlight */}
                <polyline
                  points={`${s * 1.4},${s * 0.2} ${s * 1.1},${s * 1.55} ${s * 1.7},${s * 1.65}`}
                  fill="none"
                  stroke="rgba(254,240,138,0.58)"
                  strokeWidth="0.9"
                />
              </>
            )}

            {/* 8. GLACIER / ICE (NEW!): Faceted crystal ice sheets, sharp frost fractures & snow glints */}
            {preset === 'glacier' && (
              <>
                <polygon points={`0,0 ${s * 1.7},${s * 0.4} ${s * 1.1},${s * 1.9} 0,${s * 1.5}`} fill="rgba(186,230,253,0.12)" stroke="rgba(224,242,254,0.34)" strokeWidth="1.2" />
                <polygon points={`${s * 1.7},${s * 0.4} ${s * 3},0 ${s * 3},${s * 1.8} ${s * 1.9},${s * 2.2} ${s * 1.1},${s * 1.9}`} fill="rgba(56,189,248,0.09)" stroke="rgba(186,230,253,0.28)" strokeWidth="1.1" />
                <path d={`M ${s * 0.3} ${s * 2.4} L ${s * 1.1} ${s * 1.9} L ${s * 2.5} ${s * 2.7}`} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
                <path d={`M ${s * 2.1} ${s * 0.8} L ${s * 2.35} ${s * 0.55} M ${s * 2.22} ${s * 0.67} L ${s * 2.42} ${s * 0.85}`} stroke="rgba(255,255,255,0.48)" strokeWidth="1" />
                <circle cx={s * 0.8} cy={s * 0.7} r="1.8" fill="rgba(255,255,255,0.55)" />
                <circle cx={s * 2.45} cy={s * 2.15} r="2.2" fill="rgba(224,242,254,0.45)" />
              </>
            )}

            {/* 9. SWAMP (NEW!): Murky peat puddles, mossy stepping stones, lily pads & reeds */}
            {preset === 'swamp' && (
              <>
                <ellipse cx={s * 1.15} cy={s * 1.15} rx={s * 0.85} ry={s * 0.58} fill="rgba(16,45,32,0.45)" stroke="rgba(74,222,128,0.14)" strokeWidth="1.1" />
                <ellipse cx={s * 1.15} cy={s * 1.15} rx={s * 0.58} ry={s * 0.36} fill="none" stroke="rgba(134,239,172,0.12)" strokeWidth="0.8" strokeDasharray="6 4" />
                {/* Lily pad with notch */}
                <path
                  d={`M ${s * 0.95} ${s * 1.05} L ${s * 1.16} ${s * 0.98} A ${s * 0.22} ${s * 0.22} 0 1 1 ${s * 1.12} ${s * 1.18} Z`}
                  fill="rgba(34,197,94,0.26)"
                  stroke="rgba(134,239,172,0.32)"
                  strokeWidth="0.9"
                />
                {/* Stepping stone & mud mound */}
                <ellipse cx={s * 2.4} cy={s * 0.72} rx={s * 0.32} ry={s * 0.22} fill="rgba(100,116,139,0.22)" stroke="rgba(0,0,0,0.45)" strokeWidth="1.2" />
                <ellipse cx={s * 2.25} cy={s * 2.35} rx={s * 0.44} ry={s * 0.28} fill="rgba(20,50,35,0.42)" stroke="rgba(163,230,53,0.16)" strokeWidth="1" />
                <circle cx={s * 0.45} cy={s * 2.45} r="2.2" fill="rgba(163,230,53,0.42)" />
              </>
            )}

            {/* 10. ARENA / COLISEUM (NEW!): Raked battle sand, boot scuffs & gladiatorial dust */}
            {preset === 'arena' && (
              <>
                <path d={`M 0 ${s * 0.55} Q ${s * 1.5} ${s * 0.35}, ${s * 3} ${s * 0.55}`} fill="none" stroke="rgba(253,224,171,0.16)" strokeWidth="1.8" />
                <path d={`M 0 ${s * 1.55} Q ${s * 1.5} ${s * 1.78}, ${s * 3} ${s * 1.55}`} fill="none" stroke="rgba(68,36,14,0.26)" strokeWidth="2.2" />
                <path d={`M 0 ${s * 2.55} Q ${s * 1.5} ${s * 2.38}, ${s * 3} ${s * 2.55}`} fill="none" stroke="rgba(253,224,171,0.14)" strokeWidth="1.6" />
                {/* Old combat drag & weapon scrape marks */}
                <line x1={s * 0.5} y1={s * 0.9} x2={s * 1.25} y2={s * 1.2} stroke="rgba(127,29,29,0.22)" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx={s * 2.25} cy={s * 2.05} r="2.5" fill="rgba(68,36,14,0.34)" />
                <circle cx={s * 0.85} cy={s * 2.25} r="1.8" fill="rgba(254,240,199,0.22)" />
              </>
            )}

            {/* 11. ABYSS / DEMONIC (NEW!): Scorched crimson-obsidian slabs & hellish runic veins */}
            {preset === 'abyss' && (
              <>
                <rect x="2" y="2" width={s * 1.46} height={s * 1.46} fill="rgba(10,3,6,0.52)" stroke="rgba(220,38,38,0.38)" strokeWidth="1.4" />
                <rect x={s * 1.52} y={s * 1.52} width={s * 1.46} height={s * 1.46} fill="rgba(15,4,8,0.48)" stroke="rgba(220,38,38,0.34)" strokeWidth="1.4" />
                <path d={`M ${s * 1.5} 0 L ${s * 1.5} ${s * 3} M 0 ${s * 1.5} L ${s * 3} ${s * 1.5}`} stroke="rgba(239,68,68,0.26)" strokeWidth="1.2" />
                <polygon
                  points={`${s * 0.75},${s * 0.35} ${s * 1.12},${s * 0.75} ${s * 0.75},${s * 1.15} ${s * 0.38},${s * 0.75}`}
                  fill="none"
                  stroke="rgba(248,113,113,0.32)"
                  strokeWidth="1"
                />
                <path d={`M ${s * 1.8} ${s * 0.5} L ${s * 2.3} ${s * 0.9} L ${s * 2.75} ${s * 0.6}`} fill="none" stroke="rgba(239,68,68,0.42)" strokeWidth="1.3" />
              </>
            )}

            {/* 12. CITY / COBBLESTONE (NEW!): Detailed irregular medieval cobblestone pavers */}
            {preset === 'city' && (
              <>
                {[
                  [0.06, 0.08, 0.88, 0.62],
                  [1.0, 0.06, 0.94, 0.66],
                  [2.0, 0.08, 0.92, 0.62],
                  [0.06, 0.78, 0.62, 0.66],
                  [0.74, 0.78, 0.98, 0.66],
                  [1.78, 0.78, 1.14, 0.66],
                  [0.06, 1.52, 1.08, 0.64],
                  [1.2, 1.52, 0.86, 0.64],
                  [2.12, 1.52, 0.8, 0.64],
                  [0.06, 2.24, 0.76, 0.68],
                  [0.88, 2.24, 1.04, 0.68],
                  [1.98, 2.24, 0.94, 0.68],
                ].map(([rx, ry, rw, rh], idx) => (
                  <rect
                    key={idx}
                    x={s * rx}
                    y={s * ry}
                    width={s * rw}
                    height={s * rh}
                    rx="4"
                    fill={idx % 3 === 0 ? 'rgba(255,255,255,0.06)' : idx % 3 === 1 ? 'rgba(0,0,0,0.16)' : 'rgba(148,163,184,0.05)'}
                    stroke="rgba(8,10,16,0.72)"
                    strokeWidth="1.5"
                  />
                ))}
              </>
            )}

            {/* 13. OCEAN / SHIP DECK (NEW!): Rolling stylized ocean waves + sea-foam crests */}
            {preset === 'ocean' && (
              <>
                {[0.45, 1.45, 2.45].map((wy, i) => (
                  <g key={wy}>
                    <path
                      d={`M 0 ${s * wy} Q ${s * 0.75} ${s * (wy - 0.28)}, ${s * 1.5} ${s * wy} T ${s * 3} ${s * wy}`}
                      fill="none"
                      stroke={i % 2 === 0 ? 'rgba(125,211,252,0.28)' : 'rgba(56,189,248,0.22)'}
                      strokeWidth="2.2"
                    />
                    <path
                      d={`M ${s * 0.35} ${s * (wy + 0.25)} Q ${s * 0.9} ${s * (wy + 0.1)}, ${s * 1.45} ${s * (wy + 0.25)}`}
                      fill="none"
                      stroke="rgba(224,242,254,0.24)"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              </>
            )}

            {/* 14. SANCTUARY / CELESTIAL TEMPLE (NEW!): Ivory & gold cathedral diamond mosaic */}
            {preset === 'sanctuary' && (
              <>
                <polygon
                  points={`${s * 1.5},0 ${s * 3},${s * 1.5} ${s * 1.5},${s * 3} 0,${s * 1.5}`}
                  fill="rgba(254,243,199,0.07)"
                  stroke="rgba(212,173,92,0.34)"
                  strokeWidth="1.4"
                />
                <polygon
                  points={`${s * 1.5},${s * 0.45} ${s * 2.55},${s * 1.5} ${s * 1.5},${s * 2.55} ${s * 0.45},${s * 1.5}`}
                  fill="rgba(253,224,71,0.04)"
                  stroke="rgba(232,198,131,0.24)"
                  strokeWidth="1"
                />
                <circle cx={s * 1.5} cy={s * 1.5} r={s * 0.16} fill="rgba(232,198,131,0.22)" />
              </>
            )}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#floor-pat-${preset})`} />

        {/* Theme-Tailored Architectural Centerpiece Motif */}

        {preset === 'arena' && (
          <g stroke="rgba(232,198,131,0.22)" fill="none">
            <circle cx="50%" cy="50%" r={s * 4.5} strokeWidth="3" />
            <circle cx="50%" cy="50%" r={s * 3.2} strokeWidth="1.2" strokeDasharray="12 8" />
            <circle cx="50%" cy="50%" r={s * 1.2} strokeWidth="1.6" stroke="rgba(220,38,38,0.28)" />
          </g>
        )}
        {preset === 'abyss' && (
          <g stroke="rgba(239,68,68,0.24)" fill="none">
            <circle cx="50%" cy="50%" r={s * 3.4} strokeWidth="2.2" />
            <circle cx="50%" cy="50%" r={s * 2.8} strokeWidth="1.2" strokeDasharray="14 8" />
          </g>
        )}
      </svg>

      {/* Animated Ambient Torchlight / Magma / Wisp / Sunbeam Pools */}
      {ambientLights.map((t, i) => (
        <div
          key={i}
          className={`absolute ${t.size || 'w-64 h-64'} -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none animate-torch-flicker`}
          style={{
            left: t.x,
            top: t.y,
            background: `radial-gradient(circle, ${t.color} 0%, transparent 70%)`,
          }}
        />
      ))}

      <div className="absolute inset-0 pointer-events-none" style={{backgroundImage:grain,mixBlendMode:'overlay',opacity:.34}}/>
      {['crypt','castle','sanctuary','arena'].includes(preset)&&<Seal size={s*6.6}/>}
      {/* Deep Atmospheric Corner Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ boxShadow: 'inset 0 0 95px rgba(0, 0, 0, 0.82)' }}
      />
    </>
  );
};

export const BattleScarsLayer: React.FC<{
  scars: NonNullable<TacticalMap['battleScars']>;
  cellPx: number;
}> = ({ scars, cellPx }) => {
  if (!scars.length) return null;
  return (
    <div className="absolute inset-0 pointer-events-none z-[5]">
      {scars.map((scar) => {
        const pxSize = Math.max(1, scar.size) * cellPx * 1.35;
        const left = (scar.x + Math.max(1, scar.size) / 2) * cellPx - pxSize / 2;
        const top = (scar.y + Math.max(1, scar.size) / 2) * cellPx - pxSize / 2;
        return (
          <svg
            key={scar.id}
            viewBox="0 0 120 120"
            className="absolute pointer-events-none"
            style={{
              left,
              top,
              width: pxSize,
              height: pxSize,
              transform: `rotate(${scar.rotation}deg)`,
              opacity: 0.88,
            }}
          >
            {scar.kind === 'black-flash' && (
              <g>
                <circle cx="60" cy="60" r="34" fill="rgba(4,4,8,0.68)" />
                <circle cx="60" cy="60" r="24" fill="rgba(185,28,28,0.22)" />
                <g stroke="#dc2626" strokeWidth="3.5" fill="none" strokeLinecap="round">
                  <polyline points="60,60 44,40 24,28 10,14" />
                  <polyline points="60,60 80,44 96,26 112,18" />
                  <polyline points="60,60 42,78 22,94 12,108" />
                  <polyline points="60,60 78,80 98,96 110,108" />
                  <polyline points="60,60 58,30 66,8" />
                  <polyline points="60,60 64,92 54,112" />
                </g>
                <g stroke="#050507" strokeWidth="1.8" fill="none" strokeLinecap="round">
                  <polyline points="60,60 44,40 24,28 10,14" />
                  <polyline points="60,60 80,44 96,26 112,18" />
                  <polyline points="60,60 42,78 22,94 12,108" />
                  <polyline points="60,60 78,80 98,96 110,108" />
                </g>
              </g>
            )}
            {scar.kind === 'blood-slash' && (
              <g>
                <ellipse cx="60" cy="62" rx="34" ry="24" fill="rgba(127,29,29,0.52)" />
                <ellipse cx="44" cy="48" rx="16" ry="12" fill="rgba(153,27,27,0.46)" />
                <circle cx="88" cy="40" r="6" fill="rgba(153,27,27,0.58)" />
                <circle cx="28" cy="82" r="5" fill="rgba(127,29,29,0.54)" />
                <circle cx="96" cy="76" r="4" fill="rgba(185,28,28,0.52)" />
                <path d="M 18 96 Q 58 58, 102 22" stroke="rgba(15,4,6,0.88)" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                <path d="M 20 94 Q 58 58, 100 24" stroke="rgba(220,38,38,0.65)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              </g>
            )}
            {scar.kind === 'crater' && (
              <g>
                <circle cx="60" cy="60" r="32" fill="rgba(10,10,14,0.58)" stroke="rgba(148,163,184,0.28)" strokeWidth="2" />
                <circle cx="60" cy="60" r="18" fill="rgba(5,5,8,0.5)" />
                <g stroke="rgba(15,15,20,0.85)" strokeWidth="2.5" fill="none">
                  <polyline points="60,60 36,36 16,28" />
                  <polyline points="60,60 88,38 106,24" />
                  <polyline points="60,60 34,86 18,104" />
                  <polyline points="60,60 86,84 104,100" />
                  <polyline points="60,60 60,22 68,10" />
                </g>
              </g>
            )}
            {scar.kind === 'scorch' && (
              <g>
                <circle cx="60" cy="60" r="38" fill="rgba(12,8,6,0.65)" />
                <circle cx="60" cy="60" r="24" fill="rgba(154,52,18,0.26)" />
                <g stroke="rgba(249,115,22,0.65)" strokeWidth="2" fill="none">
                  <polyline points="60,60 40,42 26,34" />
                  <polyline points="60,60 82,46 96,36" />
                  <polyline points="60,60 46,82 32,96" />
                  <polyline points="60,60 76,80 92,94" />
                </g>
              </g>
            )}
            {scar.kind === 'frost-shatter' && (
              <g>
                <polygon points="60,18 76,44 104,60 76,76 60,102 44,76 16,60 44,44" fill="rgba(125,211,252,0.24)" stroke="rgba(224,242,254,0.72)" strokeWidth="2" />
                <line x1="20" y1="60" x2="100" y2="60" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
                <line x1="60" y1="20" x2="60" y2="100" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              </g>
            )}
            {scar.kind === 'acid-pool' && (
              <g>
                <ellipse cx="60" cy="60" rx="36" ry="26" fill="rgba(22,101,52,0.52)" stroke="rgba(74,222,128,0.52)" strokeWidth="1.8" />
                <circle cx="48" cy="54" r="6" fill="rgba(134,239,172,0.38)" />
                <circle cx="72" cy="66" r="4.5" fill="rgba(163,230,53,0.45)" />
                <circle cx="64" cy="48" r="3" fill="rgba(187,247,208,0.5)" />
              </g>
            )}
          </svg>
        );
      })}
    </div>
  );
};
