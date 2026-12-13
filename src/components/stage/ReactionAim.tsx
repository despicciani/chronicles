import { Cloud, Flame, Snowflake, Zap } from 'lucide-react';
import type { ElementalComboResult } from '../../shared/rulesEngine';

function styleOf(combo:ElementalComboResult) {
  if (combo.vfxKind==='lightning') return {Icon:Zap, color:'#ffdf91', name:'Água eletrificada', effect:'Atordoado'};
  if (combo.nextSurface==='ice') return {Icon:Snowflake, color:'#b9ecff', name:'Congelamento', effect:'Caído'};
  if (combo.nextSurface==='fire') return {Icon:Flame, color:'#ffac7d', name:'Ácido inflamado', effect:''};
  return {Icon:Cloud, color:'#e7decc', name:'Vapor', effect:''};
}

export function ReactionHint({combo,count}:{combo:ElementalComboResult;count:number}) {
  const {Icon,color,name,effect}=styleOf(combo);
  return <div className="reaction-hint" style={{color}}>
    <Icon size={15} aria-hidden="true"/>
    <div><b>{name}</b> · +{combo.bonusDamageFormula} {combo.bonusDamageType}{effect && ' · '+effect}
      <small>{count===0?'Sem alvo visível no chão':count===1?'1 alvo no chão':count+' alvos no chão'}</small>
    </div>
  </div>;
}

// Trace only edges shared by cells in the predicted reaction. This also handles
// several disconnected patches reached by the same cast.
export function ReactionAim({combo,unit}:{combo:ElementalComboResult;unit:number}) {
  const {color}=styleOf(combo);
  const cells=combo.affectedCells;
  const keys=new Set(cells.map(p=>p.x+','+p.y));
  let fill='',rim='',links='';
  for(const {x,y} of cells){
    fill+='M'+x+' '+y+'h1v1h-1Z';
    if(!keys.has((x-1)+','+y))rim+='M'+x+' '+y+'v1';
    if(!keys.has(x+','+(y-1)))rim+='M'+x+' '+y+'h1';
    if(!keys.has((x+1)+','+y))rim+='M'+(x+1)+' '+y+'v1';
    else links+='M'+(x+.68)+' '+(y+.5)+'l.25 -.06 .14 .12 .25 -.06';
    if(!keys.has(x+','+(y+1)))rim+='M'+x+' '+(y+1)+'h1';
    else links+='M'+(x+.5)+' '+(y+.68)+'l-.06 .25 .12 .14 -.06 .25';
  }
  return <svg data-reaction-cells={cells.length} width="100%" height="100%" aria-hidden="true"
    className="absolute inset-0 pointer-events-none z-10">
    <g transform={'scale('+unit+')'} fill="none" stroke={color} strokeLinejoin="round">
      <path d={fill} stroke="none" fill={color} opacity=".16"/>
      <path d={rim} strokeWidth={2} strokeDasharray="6 3" vectorEffect="non-scaling-stroke" className="reaction-rim"/>
      <path d={links} strokeWidth={1.6} strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
    </g>
  </svg>;
}
