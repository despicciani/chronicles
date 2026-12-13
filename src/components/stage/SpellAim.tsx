import {coneHalfAngle} from '../../shared/areaGeometry';
import { useId, type MouseEventHandler } from 'react';
import type { AoETemplate, ProjectileVfxKind } from '../../shared/types';

const sigils: Partial<Record<ProjectileVfxKind,string>> = {
  fireball:'M0 -7 Q5 -3 3 1 Q7 0 5 -3 Q10 7 0 9 Q-7 7 -5 1 Q-1 -2 0 -7Z',
  frost:'M0 -7V7 M-6 -4L6 4 M-6 4L6 -4 M-2 -5L0 -3L2 -5',
  heal:'M0 -7V7 M-7 0H7 M-4 -4Q0 -8 4 -4',
  lightning:'M2 -8L-5 1H0L-2 8L6 -2H1Z',
};

type Props = {
  shape: AoETemplate['shape']; x: number; y: number; radius: number; angle: number;
  cellPx: number; widthSquares?: number; color: string; kind?: ProjectileVfxKind; placed?: boolean;
  title?: string; onMouseDown?: MouseEventHandler<SVGGElement>; onContextMenu?: MouseEventHandler<SVGGElement>;
};

// Coordinates use cells. For a cast, radius is the sphere radius or the full
// length/side of other shapes. Placed templates store a half-side for cubes.
export function SpellAim({shape,x,y,radius,angle,cellPx,color,kind,placed,widthSquares,title,onMouseDown,onContextMenu}: Props) {
  const id = useId().replace(/:/g,'');
  const length = radius * cellPx;
  const half = shape === 'cube' && !placed ? length / 2 : length;
  const beam = cellPx * (widthSquares ?? (placed ? 1.5 : 1)) / 2;
  const halfAngle = coneHalfAngle;
  const end = length * Math.cos(halfAngle), spread = length * Math.sin(halfAngle);
  const box = Math.max(length, shape === 'line' ? beam : 0, 10) + 8;
  const path = shape === 'cube' ? `M${-half} ${-half}h${2*half}v${2*half}h${-2*half}Z`
    : shape === 'line' ? `M0 ${-beam}H${length}V${beam}H0Z`
    : `M0 0L${end} ${-spread}A${length} ${length} 0 0 1 ${end} ${spread}Z`;
  const directional = shape === 'line' || shape === 'cone';
  const glyph = kind && sigils[kind];
  return <svg aria-hidden="true" className="absolute pointer-events-none overflow-visible" width={box*2} height={box*2}
    viewBox={[-box,-box,2*box,2*box].join(' ')}
    style={{left:x*cellPx-box,top:y*cellPx-box,color}}>
    <defs>
      <radialGradient id={id+'-wash'}><stop stopColor="currentColor" stopOpacity=".025"/>
        <stop offset=".76" stopColor="currentColor" stopOpacity=".07"/><stop offset="1" stopColor="currentColor" stopOpacity=".22"/></radialGradient>
      {shape==='sphere' ? <circle id={id+'-shape'} r={length}/> : <path id={id+'-shape'} d={path}/>}
    </defs>
    <g transform={'rotate('+(directional ? angle : 0)+')'} onMouseDown={onMouseDown} onContextMenu={onContextMenu}
      style={onMouseDown ? {pointerEvents:'visiblePainted',cursor:'grab'} : undefined}>
      {title && <title>{title}</title>}
      <use href={'#'+id+'-shape'} fill={'url(#'+id+'-wash)'} stroke="#1c1615" strokeOpacity=".72" strokeWidth="3"/>
      <use href={'#'+id+'-shape'} fill="none" stroke="currentColor" strokeWidth="1.65"/>
      <g fill="none" stroke="currentColor" pointerEvents="none">
        {shape==='sphere' && Array.from({length:8},(_,i)=><g key={i} transform={'rotate('+i*45+')'}>
          <path d={`M-3 ${-length+4}l3 -5 3 5`} strokeWidth="1.2"/>
          <path d={`M${-.15*length} ${-.954*length} Q0 ${-.98*length} ${.15*length} ${-.954*length}`} opacity=".65"/>
        </g>)}
        {shape==='cube' && [0,90,180,270].map(deg=><path key={deg} transform={'rotate('+deg+')'} d={`M${-half+4} ${-half*.65}V${-half+4}H${-half*.65}`} opacity=".75"/>)}
        {directional && <path d={`M8 0H${length-7}m-5 -3 5 3-5 3`} opacity=".65" strokeDasharray="6 3"/>}
        <circle r="3.4" fill="#211c1a"/>
        {glyph && <path className={'aim-mark-'+kind} d={glyph} transform={directional ? 'translate(17 0)' : 'translate(0 '+(-length+12)+')'} strokeWidth="1.4"/>}
      </g>
    </g>
  </svg>;
}
