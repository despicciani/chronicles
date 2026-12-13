import { memo, useId } from 'react';
import { Droplets, Flame, FlaskConical, Snowflake } from 'lucide-react';
import type { ElementalSurfaceKind, TacticalMap } from '../../shared/types';
import { surfaceText } from '../../shared/groundSurface';

const styles = {
  fire: {Icon:Flame, light:'#ffbd70', dark:'#b83a10', lines:'M4 36Q11 33 9 26T16 13M28 44Q40 36 36 28T41 10',glints:'M7 15l3 -5M23 8l2 -4M18 40l3 -5'},
  ice: {Icon:Snowflake, light:'#b9edff', dark:'#367ca5', lines:'M0 14L14 19 18 12 36 6 48 14M9 48L15 36 10 29 14 19M36 6L34 16 40 30 30 40 38 48',glints:'M4 30l8 -9M23 44l7 -7M29 12l4 -4'},
  acid: {Icon:FlaskConical, light:'#c5ea87', dark:'#50862b', lines:'M6 12a4 4 0 1 1 8 0a4 4 0 1 1 -8 0M32 37a5 4 0 1 1 10 0a5 4 0 1 1 -10 0',glints:'M8 35h1M35 9h1M28 40h1'},
  water: {Icon:Droplets, light:'#9fdaef', dark:'#185889', lines:'M0 9q6 4 12 0t12 0 12 0 12 0M0 38q6 -4 12 0t12 0 12 0 12 0',glints:'M6 17h5M34 30h7M24 43h3'},
} as const;

export function SurfaceHint({kind,config,teleport=false}:{kind:ElementalSurfaceKind;config:TacticalMap['surfaceConfig'];teleport?:boolean}) {
  const {Icon,light} = styles[kind];
  return <div className="surface-hint" data-contact={kind} style={{color:light}}>
    <Icon size={14} aria-hidden="true"/>{surfaceText(kind,config,teleport)}
  </div>;
}

type Props = { cells: TacticalMap['elementalSurfaces']; unit:number; fog:Set<string>|null; lit:Set<string>|null };

// One paint layer per element. Shared edges stay open and hidden neighbours never affect the outline.
export const SurfaceLayer = memo(function SurfaceLayer({cells,unit,fog,lit}:Props) {
  const id = useId().replace(/:/g,'');
  if (!cells) return null;
  const groups = new Map<ElementalSurfaceKind,{fill:string;edge:string}>();
  const at = (key:string) => (!fog || fog.has(key)) && (!lit || lit.has(key)) ? cells[key] : undefined;
  for(const key of Object.keys(cells)){
    const kind = at(key);
    if(!kind || !Object.hasOwn(styles,kind)) continue;
    const [x,y] = key.split(',').map(Number);
    if(!Number.isInteger(x)||!Number.isInteger(y))continue;
    let group=groups.get(kind);
    if(!group) {group={fill:'',edge:''};groups.set(kind,group);}
    group.fill += 'M'+x+' '+y+'h1v1h-1Z';
    if(at(x+','+(y-1))!==kind) group.edge+='M'+x+' '+y+'h1';
    if(at(x+','+(y+1))!==kind) group.edge+='M'+x+' '+(y+1)+'h1';
    if(at((x-1)+','+y)!==kind) group.edge+='M'+x+' '+y+'v1';
    if(at((x+1)+','+y)!==kind) group.edge+='M'+(x+1)+' '+y+'v1';
  }
  if(!groups.size)return null;
  return <svg className="absolute inset-0 pointer-events-none z-5" width="100%" height="100%" aria-hidden="true">
    <g transform={'scale('+unit+')'}>{Array.from(groups,([kind,{fill,edge}])=>{
      const {Icon,light,dark,lines,glints}=styles[kind];
      const paint=id+'-'+kind;
      return <g key={kind} data-surface={kind}>
        <defs>
          <pattern id={paint} patternUnits="userSpaceOnUse" width="1" height="1" viewBox="0 0 48 48">
            <rect width="48" height="48" fill={dark} opacity=".42"/>
            <g fill="none" stroke={light} strokeLinecap="round">
              <path d={lines} opacity=".34"/>
              <path d={glints} className="surface-glint" opacity=".7" strokeWidth={kind==='acid'?3:1.6}/>
            </g>
            {unit>=18 && <Icon x="15" y="15" width="18" height="18" color={light} fill="#13111580" strokeWidth={2}/>}
          </pattern>
        </defs>
        <path fill={'url(#'+paint+')'} d={fill}/>
        <path fill="none" stroke={light} strokeOpacity=".84" strokeWidth={1.35} vectorEffect="non-scaling-stroke" d={edge}/>
      </g>;
    })}</g>
  </svg>;
});
