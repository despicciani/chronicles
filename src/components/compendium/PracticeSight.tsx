import {useId,useMemo} from 'react';
import type {MapToken,TacticalMap} from '../../shared/types';
import type {practiceTarget} from '../../shared/abilityRehearsal';
import {getEffectiveTerrainCells,getEffectiveWallMeta} from '../../shared/rulesEngine';
import {getWallSvgGeometry} from '../../shared/wallGeometry';
import './practiceSight.css';

type Target=ReturnType<typeof practiceTarget>;
const center=(t:MapToken)=>({x:t.x+(t.size||1)/2,y:t.y+(t.size||1)/2});
const tone=(t:Target)=>t.sight?.blocked?'#f69e88':t.sight?.cover?'#e3bd73':'#94d2c0';

export function PracticeTerrain({map,left,top,width,height}:{map:TacticalMap;left:number;top:number;width:number;height:number}){
  const walls=useMemo(()=>{
    const meta=getEffectiveWallMeta(map);
    return Object.entries(getEffectiveTerrainCells(map)).flatMap(([key,kind])=>{
      const [x,y]=key.split(',').map(Number);
      if(x<left||x>=left+width||y<top||y>=top+height||kind==='difficult')return [];
      if(kind==='cover')return [<rect key={key} x={x+.09} y={y+.09} width=".82" height=".82" fill="#94734a" rx=".08"/>];
      const shape=getWallSvgGeometry(meta[key]?.shape||'full',x,y,1);
      return [shape.kind==='rect'?<rect key={key} x={shape.rx} y={shape.ry} width={shape.rw} height={shape.rh}/>:
        <polygon key={key} points={shape.points}/>];
    });
  },[map,left,top,width,height]);
  return <g fill="#717783">{walls}</g>;
}

export function PracticeSight({map,source,targets}:{map:TacticalMap;source:MapToken;targets:Target[]}){
  const grid=useId().replace(/:/g,'');
  const origin=center(source);
  const points=targets.map(t=>center(map.tokens.find(token=>token.id===t.id)!));
  const xs=[origin.x,...points.map(p=>p.x)],ys=[origin.y,...points.map(p=>p.y)];
  const left=Math.floor(Math.min(...xs))-1,top=Math.floor(Math.min(...ys))-1;
  const width=Math.ceil(Math.max(...xs))-left+1,height=Math.ceil(Math.max(...ys))-top+1;
  const radius=Math.max(.36,width/40,height/23);
  return <div className="practice-sight">
    <svg viewBox={[left-radius,top-radius,width+2*radius,height+2*radius].join(' ')} role="img" aria-label={'Linhas de visão de '+source.name}>
      <defs><pattern id={grid} width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 1V0H1" fill="none" stroke="#9c927356" strokeWidth=".04"/></pattern></defs>
      <rect x={left} y={top} width={width} height={height} fill={'url(#'+grid+')'}/>
      <PracticeTerrain {...{map,left,top,width,height}}/>
      {map.tokens.filter(t=>!t.isHidden&&t.hp>0&&t.id!==source.id&&!targets.some(o=>o.id===t.id)).map(t=>{
        const p=center(t);
        return <circle key={t.id} cx={p.x} cy={p.y} r=".28" fill="#645b50" stroke="#958776" strokeWidth=".05"><title>{t.name}</title></circle>;
      })}
      {points.map((p,i)=><line key={i} x1={origin.x} y1={origin.y} x2={p.x} y2={p.y} stroke={tone(targets[i])}
        strokeWidth={radius*.16} strokeDasharray={targets[i].sight?.blocked?radius*.55:undefined}/>)}
      <g transform={'translate('+origin.x+' '+origin.y+') rotate(45)'}><rect x={-radius*.8} y={-radius*.8} width={1.6*radius} height={1.6*radius} fill="#ffdf9b" stroke="#181818" strokeWidth=".06"><title>{source.name}</title></rect></g>
      {points.map((p,i)=><g key={i}>
        <title>{targets[i].name}</title>
        <circle cx={p.x} cy={p.y} r={radius} fill="#16191e" stroke={tone(targets[i])} strokeWidth={radius*.16}/>
        <text x={p.x} y={p.y} dy=".34em" fill={tone(targets[i])} textAnchor="middle" fontSize={radius*1.28}>{i+1}</text>
      </g>)}
    </svg>
    <div>
      <small>◆ {source.name} · {targets[0].sight?.limit===null?'Reação':targets[0].sight?.limit===1?'1 quadrado de alcance':targets[0].sight?.limit+' quadrados de alcance'}</small>
      {targets.map((t,i)=>{
        const s=t.sight!;
        return <div key={t.id} style={{color:tone(t)}}>
          <b>{i+1}</b><div><strong>{t.name}</strong> · {s.steps} q {s.vertical>0&&' · desnível '+s.vertical.toLocaleString('pt-BR')+' m'}
            <span>{s.blocked||(s.cover?'Cobertura +'+s.cover+' · CA '+(t.armor-s.cover)+' → '+t.armor:'Linha livre')}</span>
          </div>
        </div>;
      })}
    </div>
  </div>;
}
