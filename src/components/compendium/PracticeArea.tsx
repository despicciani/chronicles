import {useId,useState} from 'react';
import {Crosshair,RotateCcw,RotateCw,Scan} from 'lucide-react';
import {tokenCenter,type PracticePoint,type practiceArea} from '../../shared/areaPractice';
import type {MapToken,TacticalMap} from '../../shared/types';
import {coneHalfAngle} from '../../shared/areaGeometry';
import {PracticeTerrain} from './PracticeSight';
import './practiceArea.css';

type Props={map:TacticalMap;source:MapToken;view:ReturnType<typeof practiceArea>;aim:(point:PracticePoint,free:boolean)=>void};
export function PracticeArea({map,source,view:v,aim}:Props){
  const [wide,fit]=useState(false);
  const grid=useId().replace(/:/g,'');
  const {x,y,angle,radius:r,shape,placement,blocked,free}=v;
  const caster=tokenCenter(source);
  const directional=shape==='cone'||shape==='line';
  const height=wide?map.gridHeight:Math.min(map.gridHeight,Math.max(12,Math.ceil(r*2+3)));
  const width=wide?map.gridWidth:Math.min(map.gridWidth,Math.ceil(height*1.5));
  const [focus,setFocus]=useState(caster);
  const left=Math.floor(Math.max(0,Math.min(map.gridWidth-width,focus.x-width/2)));
  const top=Math.floor(Math.max(0,Math.min(map.gridHeight-height,focus.y-height/2)));
  const scale=Math.max(.36,width/55,height/37);
  const tint=blocked?'#ff9a82':v.heal?'#91d7b4':'#edbd75';
  const end=r*Math.cos(coneHalfAngle),spread=r*Math.sin(coneHalfAngle);
  const move=(dx:number,dy:number,turn=0)=>{
    const next={x:x+dx,y:y+dy,angle:angle+turn};
    if(!wide&&(next.x<left||next.y<top||next.x>left+width||next.y>top+height))setFocus(next);
    aim(next,free);
  };
  const problem=placement.problem==='range'?'Fora de alcance':placement.problem==='wall'?'Linha de visão bloqueada':'';
  return <section className="practice-area">
    <svg tabIndex={0} role="application" aria-label="Posicionar magia com clique ou setas. Q e E giram o molde." viewBox={[left,top,width,height].join(' ')}
      onKeyDown={e=>{
        const step=e.shiftKey?1:.5;
        switch(e.key.toLowerCase()){
          case 'arrowleft':move(-step,0);break;
          case 'arrowright':move(step,0);break;
          case 'arrowup':move(0,-step);break;
          case 'arrowdown':move(0,step);break;
          case 'q':if(directional)move(0,0,-15);break;
          case 'e':if(directional)move(0,0,15);break;
          default:return;
        }
        e.preventDefault();e.stopPropagation();
      }}
      onPointerDown={e=>{
        if(e.button!==0)return;
        const matrix=e.currentTarget.getScreenCTM();
        if(!matrix)return;
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
        if(p.x<left||p.y<top||p.x>left+width||p.y>top+height)return;
        e.currentTarget.focus({preventScroll:true});
        aim({x:p.x,y:p.y,angle},free);
      }}>
      <defs><pattern id={grid} width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 1V0H1" fill="none" stroke="#aba27e50" strokeWidth=".04"/></pattern></defs>
      <rect x={left} y={top} width={width} height={height} fill={'url(#'+grid+')'}/>
      <PracticeTerrain {...{map,left,top,width,height}}/>
      <line x1={caster.x} y1={caster.y} x2={x} y2={y} stroke={tint} strokeDasharray=".22 .16" strokeWidth=".07"/>
      <g transform={'translate('+x+' '+y+') rotate('+angle+')'} stroke={tint} fill={tint} fillOpacity=".16" strokeWidth=".075">
        {shape==='sphere'?<circle r={r}/>:shape==='cube'?<rect x={-r/2} y={-r/2} width={r} height={r}/>:
          shape==='line'?<rect x="0" y="-.5" width={r} height="1"/>:<path d={'M0 0L'+end+' '+(-spread)+'A'+r+' '+r+' 0 0 1 '+end+' '+spread+'Z'}/>}
        <circle r=".18" fillOpacity="1"/>
        <path d="M-.4 0H.4M0 -.4V.4"/>
      </g>
      {map.tokens.filter(t=>!t.isHidden||t.id===source.id).map(t=>{
        const p=tokenCenter(t),number=v.hits.indexOf(t)+1;
        const color=number?(v.allies.includes(t)&&!v.heal?'#f79d88':'#a1e1cc'):t.id===source.id?'#ffe2a2':'#aaa091';
        return <g key={t.id} transform={'translate('+p.x+' '+p.y+')'}>
          <title>{t.name}</title>
          {source.id===t.id&&<rect x={-scale*1.1} y={-scale*1.1} width={scale*2.2} height={scale*2.2} transform="rotate(45)" fill="#edc677"/>}
          <circle r={scale} stroke={color} strokeWidth=".08" fill="#15171a"/>
          <text textAnchor="middle" dy=".34em" fontSize={scale*1.28} fill={color}>{number||t.name.slice(0,1)}</text>
        </g>;
      })}
    </svg>
    <div>
      <strong>{{sphere:'Esfera · Ø ',cube:'Cubo · ',cone:'Cone · ',line:'Linha · '}[shape]}{v.sizeMeters} m {directional&&' · '+angle+'°'}</strong>
      <small>{placement.distance.toLocaleString('pt-BR',{maximumFractionDigits:1})} m do conjurador {placement.limit>0&&' · alcance '+placement.limit+' m'}</small>
      <div className="practice-adjust">
        <button type="button" title="Centrar no conjurador" onClick={()=>{fit(false);setFocus(caster);aim({...caster,angle},free)}}><Crosshair size={14}/>Centrar</button>
        <button type="button" title="Alterar enquadramento" onClick={()=>{if(wide)setFocus({x,y});fit(!wide)}}><Scan size={14}/>{wide?'Ver de perto':'Mapa inteiro'}</button>
        {directional&&<><button type="button" aria-label="Girar 15 graus à esquerda" onClick={()=>move(0,0,-15)}><RotateCcw size={15}/></button>
          <button type="button" aria-label="Girar 15 graus à direita" onClick={()=>move(0,0,15)}><RotateCw size={15}/></button></>}
      </div>
      <small>Clique no mapa ou use as setas.{directional&&' Q e E para girar.'}</small>
      <label><input type="checkbox" checked={free} onChange={e=>aim({x,y,angle},e.target.checked)}/>Posição livre do mestre</label>
      {problem&&<p>{problem}{free?' para o jogador':''}</p>}
      {!blocked&&<div className="practice-affected">
        <strong>{v.hits.length===1?'1 alvo':v.hits.length+' alvos'}</strong>
        {!v.heal&&v.allies.length>0&&<span className="practice-friendly"> · Fogo amigo</span>}
        {v.hits.map((t,i)=><div key={t.id} data-risk={!v.heal&&v.allies.includes(t)}>{i+1} · {t.name}{!v.heal&&v.allies.includes(t)&&(t.id===source.id?' · Conjurador':' · Aliado')}</div>)}
        {v.excluded.map(({token,reason})=><small key={token.id}>{token.name} · Fora do efeito ({reason.toLowerCase()})</small>)}
      </div>}
    </div>
  </section>;
}
