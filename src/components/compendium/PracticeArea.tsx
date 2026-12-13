import {useId,useState} from 'react';
import {Crosshair,RotateCcw,RotateCw,Scan} from 'lucide-react';
import {tokenCenter,type PracticePoint,type practiceArea} from '../../shared/areaPractice';
import type {MapToken,TacticalMap} from '../../shared/types';
import {coneHalfAngle} from '../../shared/areaGeometry';
import {PracticeTerrain} from './PracticeSight';
import './practiceArea.css';

const floors={
  water:['Água','#62b6e5','M-.34-.1q.08-.12.17 0t.17 0t.17 0t.17 0M-.34.14q.08-.12.17 0t.17 0t.17 0t.17 0'],
  fire:['Fogo','#ff925c','M0 .32Q-.4.23-.18-.17L-.12 0Q.04-.1 0-.36Q.54.15 0 .32Z'],
  ice:['Gelo','#adefff','M0-.36V.36M-.31-.18L.31.18M-.31.18L.31-.18M-.1-.31L0-.2L.1-.31M-.1.31L0 .2L.1.31'],
  acid:['Ácido','#c0db79','M.2 0A.2.2 0 1 1-.2 0L0-.34ZM.24.23h.09M-.33.23h.09']
};
type Props={map:TacticalMap;source:MapToken;view:ReturnType<typeof practiceArea>;aim:(point:PracticePoint,free:boolean)=>void};
export function PracticeArea({map,source,view:v,aim}:Props){
  const [before,setBefore]=useState(false);
  const changed=Object.keys(v.overlay).length;
  const original=!!changed&&before;
  const surface=original||!changed?map.elementalSurfaces:{...map.elementalSurfaces,...v.overlay};
  const combo=v.reaction?.combo;
  const [wide,fit]=useState(false);
  const grid=useId().replace(/:/g,'');
  const {x,y,angle,radius:r,shape,placement,blocked,free,landing}=v;
  const caster=tokenCenter(source);
  const directional=!landing&&(shape==='cone'||shape==='line');
  const cursor=landing?{x:landing.point.x+.5,y:landing.point.y+.5}:{x,y};
  const height=wide?map.gridHeight:Math.min(map.gridHeight,Math.max(12,Math.ceil(r*2+3)));
  const width=wide?map.gridWidth:Math.min(map.gridWidth,Math.ceil(height*1.5));
  const [focus,setFocus]=useState(caster);
  const left=Math.floor(Math.max(0,Math.min(map.gridWidth-width,focus.x-width/2)));
  const top=Math.floor(Math.max(0,Math.min(map.gridHeight-height,focus.y-height/2)));
  const scale=Math.max(.36,width/55,height/37);
  const tint=blocked?'#ff9a82':v.heal?'#91d7b4':'#edbd75';
  const end=r*Math.cos(coneHalfAngle),spread=r*Math.sin(coneHalfAngle);
  const move=(dx:number,dy:number,turn=0)=>{
    const next={x:Math.min(map.gridWidth-.5,Math.max(0,cursor.x+dx)),y:Math.min(map.gridHeight-.5,Math.max(0,cursor.y+dy)),angle:angle+turn};
    if(!wide&&(next.x<left||next.y<top||next.x>left+width||next.y>top+height))setFocus(next);
    aim(next,free);
  };
  const problem=landing?landing.reason:placement.problem==='range'?'Fora de alcance':placement.problem==='wall'?'Linha de visão bloqueada':'';
  return <section className="practice-area">
    <svg tabIndex={0} role="application" aria-label={landing?'Escolha o destino por clique ou setas':directional?'Posicionar magia com clique ou setas. Q e E giram o molde.':'Posicionar magia com clique ou setas'} viewBox={[left,top,width,height].join(' ')}
      onKeyDown={e=>{
        const step=landing||e.shiftKey?1:.5;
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
      {Object.entries(surface||{}).map(([key,kind])=>{
        const [cx,cy]=key.split(',').map(Number);
        if(cx<left||cy<top||cx>=left+width||cy>=top+height||!floors[kind])return null;
        const [name,color,path]=floors[kind],active=!original&&!!v.overlay[key];
        return <g key={key+kind} className={active?"practice-element":undefined} transform={'translate('+(cx+.5)+' '+(cy+.5)+')'} stroke={color} opacity={active?1:.63}>
          <title>{name}</title>
          <rect x="-.48" y="-.48" width=".96" height=".96" rx=".08" fill={color} fillOpacity={active?.36:.18} strokeWidth={active?.05:0}/>
          <path d={path} fill="none" strokeWidth=".065" strokeLinecap="round"/>
        </g>;
      })}
      <PracticeTerrain {...{map,left,top,width,height}}/>
      <line x1={caster.x} y1={caster.y} x2={landing?.to.x??x} y2={landing?.to.y??y} stroke={tint} strokeDasharray=".22 .16" strokeWidth=".07"/>
      {landing&&<>
        <circle cx={caster.x} cy={caster.y} r={.47*landing.size} stroke="#d3b275" fill="#d3b27522" strokeWidth=".06" strokeDasharray=".14 .1"/>
        <rect className="practice-footprint" x={landing.point.x} y={landing.point.y} width={landing.size} height={landing.size} rx=".14"
          stroke={blocked?'#fc9077':'#89dae8'} strokeWidth=".09" fill={blocked?'#ea6e522f':'#78cfe535'}/>
      </>}
      {shape&&(!landing||landing.valid)&&<g className="practice-stencil" key={[x,y,angle,r].join()} transform={'translate('+x+' '+y+') rotate('+angle+')'} stroke={tint} fill={tint} fillOpacity=".16" strokeWidth=".075">
        {shape==='sphere'?<circle r={r}/>:shape==='cube'?<rect x={-r/2} y={-r/2} width={r} height={r}/>:
          shape==='line'?<rect x="0" y="-.5" width={r} height="1"/>:<path d={'M0 0L'+end+' '+(-spread)+'A'+r+' '+r+' 0 0 1 '+end+' '+spread+'Z'}/>}
        <circle r=".18" fillOpacity="1"/>
        <path d="M-.4 0H.4M0 -.4V.4"/>
      </g>}
      {v.tokens.filter(t=>!t.isHidden||t.id===source.id).map(t=>{
        const p=tokenCenter(t),number=v.hits.indexOf(t)+1;
        const color=number?(v.allies.includes(t)&&!v.heal?'#f79d88':'#a1e1cc'):t.id===source.id?'#ffe2a2':'#aaa091';
        return <g key={t.id} transform={'translate('+p.x+' '+p.y+')'}>
          <title>{t.name}</title>
          {source.id===t.id&&<rect x={-scale*1.1} y={-scale*1.1} width={scale*2.2} height={scale*2.2} transform="rotate(45)" fill="#edc677"/>}
          {!original&&v.reaction?.tokens.includes(t)&&<circle r={scale*1.55} stroke="#bcecff" strokeWidth=".073" fill="none" strokeDasharray=".22 .07"/>}
          <circle r={scale} stroke={color} strokeWidth=".08" fill="#15171a"/>
          {number?<text textAnchor="middle" dy=".34em" fontSize={scale*1.28} fill={color}>{number}</text>:
            <g transform={'scale('+scale+')'} fill="none" stroke={color} strokeWidth=".115" strokeLinejoin="round">
              <path d="M0-.72L.58-.44.48.24 0 .72-.48.24-.58-.44Z"/>
              <path d={source.id===t.id?'M0-.49V.42M-.35-.18H.35':'M-.3.14 0-.26.3.14'}/>
            </g>}
        </g>;
      })}
    </svg>
    <div>
      {landing&&<strong>{shape?(v.arrival?'Área na chegada':'Área na partida'):'Teleporte'}</strong>}
      {shape&&<strong>{landing?' · ':''}{{sphere:'Esfera · Ø ',cube:'Cubo · ',cone:'Cone · ',line:'Linha · '}[shape]}{v.sizeMeters} m {directional&&' · '+angle+'°'}</strong>}
      <small>{placement.distance.toLocaleString('pt-BR',{maximumFractionDigits:1})} m do conjurador {placement.limit>0&&' · alcance '+placement.limit+' m'}</small>
      <div className="practice-adjust">
        <button type="button" title="Centrar no conjurador" onClick={()=>{fit(false);setFocus(caster);aim({...(landing?{x:source.x,y:source.y}:caster),angle},free)}}><Crosshair size={14}/>Centrar</button>
        <button type="button" title="Alterar enquadramento" onClick={()=>{if(wide)setFocus(cursor);fit(!wide)}}><Scan size={14}/>{wide?'Ver de perto':'Mapa inteiro'}</button>
        {directional&&<><button type="button" aria-label="Girar 15 graus à esquerda" onClick={()=>move(0,0,-15)}><RotateCcw size={15}/></button>
          <button type="button" aria-label="Girar 15 graus à direita" onClick={()=>move(0,0,15)}><RotateCw size={15}/></button></>}
      </div>
      <small>{landing?'Escolha a casa de destino com o mouse ou as setas.':'Clique no mapa ou use as setas.'}{directional&&' Q e E para girar.'}</small>
      <label title={landing?'O mestre vê ocupantes ocultos e pode escolher casas na névoa. Alcance e obstáculos continuam valendo.':undefined}><input type="checkbox" checked={free} onChange={e=>aim({...cursor,angle},e.target.checked)}/>{landing?'Validar como mestre':'Posição livre do mestre'}</label>
      {problem&&<p role="status">{problem}{!landing&&free?' para o jogador':''}</p>}
      {landing?.valid&&<div className="practice-destination">Destino livre · {landing.point.x+1}, {landing.point.y+1}
        {v.hazard&&<small>{v.hazard}</small>}
      </div>}
      {shape&&!blocked&&<div className="practice-affected">
        <strong>{v.hits.length===1?'1 alvo':v.hits.length+' alvos'}</strong>
        {!v.heal&&v.allies.length>0&&<span className="practice-friendly"> · Fogo amigo</span>}
        {v.hits.map((t,i)=><div key={t.id} data-risk={!v.heal&&v.allies.includes(t)}>{i+1} · {t.name}{!v.heal&&v.allies.includes(t)&&(t.id===source.id?' · Conjurador':' · Aliado')}</div>)}
        {v.excluded.map(({token,reason})=><small key={token.id}>{token.name} · {combo?'Fora do impacto direto':'Fora do efeito'} ({reason.toLowerCase()})</small>)}
      </div>}
    </div>
    {!!changed&&<aside className="practice-surfaces">
      <div>
        <strong>{combo?combo.comboName.replace(/^[^A-Za-zÀ-ÿ]+/,'').split(' (')[0]:'Terreno criado'}</strong>
        <div role="group" aria-label="Terreno no mapa">
          <button type="button" aria-pressed={original} onClick={()=>setBefore(true)}>Antes</button>
          <button type="button" aria-pressed={!original} onClick={()=>setBefore(false)}>Depois</button>
        </div>
      </div>
      <div>{[...new Set(Object.values(v.overlay))].map(k=><span key={k} style={{color:floors[k][1]}}>{floors[k][0]}</span>)}
        <span>{changed===1?'1 casa':changed+' casas'}</span>
        {combo&&<span>{combo.bonusDamageFormula} · {combo.bonusDamageType}{v.condition&&' + '+v.condition}</span>}
      </div>
      {v.reaction&&<p>{v.reaction.tokens.length?'Atingidos pelo terreno':'Ninguém atingido pelo terreno'}
        {v.reaction.tokens.map(t=><span key={t.id} className={!v.hits.includes(t)?'practice-friendly':''}>{t.name}{!v.hits.includes(t)&&' (só terreno)'}</span>)}</p>}
      {v.exposure.map(({token,label})=><small key={token.id}>{token.name} · {label}</small>)}
    </aside>}
  </section>;
}
