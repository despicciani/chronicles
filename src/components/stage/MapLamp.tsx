import {useId,useMemo,useState} from 'react';
import {Check,CloudRain,Eye,Flame,LampWallUp,LightbulbOff,Wind} from 'lucide-react';
import {getEffectiveTerrainCells,getEffectiveWallMeta} from '../../shared/rulesEngine';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {presentObservers} from '../../shared/spotMarkers';
import {addLampCells,computeDarknessLitCells,weatherRadius} from '../../shared/mapLighting';
import type {GmMapMarker,TacticalMap} from '../../shared/types';
import {castLightRay} from '../DynamicDarknessCanvas';
import './map-lamp.css';

const tints=[['Fogo','#f59e0b'],['Lua','#60a5fa'],['Arcano','#a855f7'],['Esmeralda','#34d399'],['Sangue','#ef4444'],['Branco','#fef3c7']];
function tint(m:GmMapMarker){return /^#[a-f0-9]{6}$/i.test(m.lightColor||'')?m.lightColor!:'#f59e0b'}

type LampProps={map:TacticalMap;m:GmMapMarker;meters:number};
export function LampAura({m,map,meters,radius,cell}:LampProps&{radius:number;cell:number}){
  const size=radius/Math.max(.5,meters);
  const color=tint(m);
  const clipPath=useAuraClip(map,m.x+.5,m.y+.5,size);
  if(size<=0)return null;
  return <div className="vl-aura" data-light={m.id} data-motion={m.lightMotion||'flame'} style={{
    left:(m.x+.5-size)*cell,top:(m.y+.5-size)*cell,width:2*size*cell,height:2*size*cell,
    clipPath,color,animationDelay:-((m.x*17+m.y*13)%40)/10+'s',
    background:'radial-gradient(circle,'+color+'54,'+color+'24 46%,'+color+'0c 73%,transparent 100%)'}}>
    <i/>{m.lightMotion==='pulse'&&<b/>}
  </div>;
}

export function useAuraClip(map:TacticalMap,cx:number,cy:number,size:number){
  return useMemo(()=>{
    if(size<=0)return;
    const terrain=getEffectiveTerrainCells(map),walls=getEffectiveWallMeta(map);
    if(!Object.keys(terrain).length)return;
    const polygon=Array.from({length:144},(_,i)=>{
      const a=i*Math.PI/72;
      const pt=castLightRay(terrain,walls,cx,cy,Math.cos(a),Math.sin(a),size,map.gridWidth,map.gridHeight);
      return (50+50*(pt.x-cx)/size).toFixed(2)+'% '+(50+50*(pt.y-cy)/size).toFixed(2)+'%';
    });
    return 'polygon('+polygon.join(',')+')';
  },[map.gridWidth,map.gridHeight,map.terrainCells,map.wallMeta,map.gmMarkers,cx,cy,size]);
}

export function LampGlyph({m}:{m:GmMapMarker}){
  return <g strokeLinejoin="round" strokeLinecap="round" stroke="#dac18f" strokeWidth="1.2" fill="#241c19">
    <path d="M10 5V3a2 2 0 0 1 4 0v2M4 8l5-3h6l5 3zM5 8l2 11h10l2-11M7 19l-2 3h14l-2-3"/>
    {m.lightEnabled!==false?<path d="M12 18Q6 16 11 12L11 14Q14 12 12 9Q19 16 12 18Z" fill={tint(m)} stroke="#ffe8b3"/>:<path d="M9 16h6"/>}
  </g>;
}

export function LampInfo({m,map}:Pick<LampProps,'m'|'map'>){
  const on=m.lightEnabled!==false;
  const reach=weatherRadius(map,m.lightRadiusMeters??6);
  return <section className="vl-info">
    <svg width="42" height="42" viewBox="0 0 24 24" aria-hidden="true"><LampGlyph m={m}/></svg>
    <div><b>{on?'Acesa · '+reach.toLocaleString('pt-BR')+' m':'Apagada'}</b>
      <p>{on&&map.weatherEffectsEnabled&&map.weather==='rain'?'A chuva reduz o alcance à metade.':on?'Raio de iluminação':'Sem iluminação'}</p></div>
    {m.description&&<p>{m.description}</p>}
  </section>;
}

type Patch=Pick<GmMapMarker,'lightEnabled'|'lightMotion'|'lightColor'|'lightRadiusMeters'|'lightScenery'>;
export function MapLamp({m,map,meters,apply}:LampProps&{apply:(change:Patch)=>void}){
  const {campaign}=useCampaignFields('campaign');
  const observers=presentObservers(campaign,map);
  const [who,observe]=useState('');
  const viewer=observers.find(h=>h.id===who);
  const [draft,edit]=useState<Patch>({});
  const id=useId().replaceAll(':','');
  const lamp={...m,...draft};
  const radius=lamp.lightRadiusMeters??6;
  const effective=weatherRadius(map,radius);
  const on=lamp.lightEnabled!==false;
  const color=tint(lamp);
  const motion=lamp.lightMotion??'flame';
  const preview=useMemo(()=>{
    const perspective=viewer?{...map,gmMarkers:map.gmMarkers?.filter(d=>d.revealed||d.visibleToCharacterIds?.includes(viewer.id))
      .map(d=>d.id===m.id?{...d,lightRadiusMeters:radius}:d)}:map;
    const cells=viewer&&map.darknessEnabled?computeDarknessLitCells(perspective,meters,campaign,'player',viewer.id):new Set<string>();
    const terrain=getEffectiveTerrainCells(perspective);
    const fog=map.fogEnabled?new Set(map.revealedCells||[]):null;
    const obscured=fog&&!fog.has(m.x+','+m.y);
    if(!viewer&&on&&!obscured)addLampCells(cells,map,m,meters,effective,terrain);
    const span=Math.max(3,Math.ceil(radius/Math.max(.5,meters)));
    const size=2*span+1,limit=Math.max(span,Math.floor(size*.92));
    let count=0;
    const paths={lit:'',wall:'',mist:'',dark:''};
    for(let x=-limit;x<=limit;x++)for(let y=-span;y<=span;y++){
      const gx=m.x+x,gy=m.y+y;
      if(gx<0||gy<0||gx>=map.gridWidth||gy>=map.gridHeight)continue;
      const pos=gx+','+gy;
      const kind=fog&&!fog.has(pos)?'mist':viewer&&map.darknessEnabled&&!cells.has(pos)?'dark':
        cells.has(pos)?'lit':terrain[pos]==='wall'?'wall':viewer?'lit':null;
      if(kind==='lit')count++;
      if(kind)paths[kind]+='M'+(x-.5)+' '+(y-.5)+'h1v1h-1Z';
    }
    return {size,paths,count,obscured};
  },[m.id,m.x,m.y,map,meters,effective,radius,on,campaign,viewer]);
  const change=(p:Patch)=>edit(d=>({...d,...p}));
  const dirty=Object.keys(draft).length>0;
  const R=preview.size/2;
  const weather=map.weatherEffectsEnabled?map.weather:'';
  return <section className="vl-editor">
    <header><LampWallUp size={16}/>Luz da cena<button type="button" aria-pressed={on} onClick={()=>apply({lightEnabled:!on})}>
      {on?<Flame size={14}/>:<LightbulbOff size={14}/>}{on?'Acesa':'Apagada'}</button></header>
    {!!observers.length&&<label>Prévia<select aria-label="Visão da prévia" value={viewer?.id||''} onChange={e=>observe(e.target.value)}>
      <option value="">Só esta fonte</option>
      {observers.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
    </select></label>}
    <div className="vl-map" style={{color}}>
      <svg viewBox={[-R*1.84,-R,preview.size*1.84,preview.size].join(' ')} aria-label="Alcance da fonte no mapa" role="img">
        <defs>
          <pattern id={id+'grid'} width="1" height="1" x="-.5" y="-.5" patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" stroke="#cbb593" opacity=".4" strokeWidth={R*.008} fill="none"/>
          </pattern>
          <radialGradient id={id+'lamp'} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={effective/Math.max(.5,meters)+.6}>
            <stop stopColor={color}/><stop offset="1" stopColor={color} stopOpacity=".2"/>
          </radialGradient>
        </defs>
        <rect x={-R*1.84} y={-R} width={R*3.68} height={R*2} fill="#1c2226"/>
        <path d={preview.paths.wall} fill="#776a58"/>
        <path d={preview.paths.lit} fill={viewer?'#597e77':'url(#'+id+'lamp)'} data-motion={viewer?'steady':motion} className="vl-glow"/>
        <rect x={-R*1.84} y={-R} width={R*3.68} height={R*2} fill={'url(#'+id+'grid)'}/>
        <path d={preview.paths.dark} fill="#090911"/>
        <path d={preview.paths.mist} fill="#0c0e14" opacity=".92"/>
        <circle r={radius/Math.max(.5,meters)} stroke="#f0d9ad" strokeWidth={R*.012} strokeDasharray={R*.07} opacity=".65" fill="none"/>
        <circle r={R*.085} fill={on&&(!viewer||m.revealed||m.visibleToCharacterIds?.includes(viewer.id))?color:'#35363f'} stroke="#fff0ce" strokeWidth={R*.027}/>
      </svg>
      <span><Eye size={12}/>{preview.count} {preview.count===1?'casa':'casas'}</span>
      {on&&effective!==radius&&<strong>{weather==='rain'?<CloudRain size={13}/>:<Wind size={13}/>}{effective.toLocaleString('pt-BR')} m</strong>}
    </div>
    <p>{viewer?('Verde · visão total neste recorte. '+(!m.revealed&&!m.visibleToCharacterIds?.includes(viewer.id)?'A fonte está oculta para este herói.':
      !map.darknessEnabled?'Escuridão desligada.':'Inclui outras luzes e visão pessoal.')):preview.obscured?'A névoa encobre a fonte para os jogadores.':!m.revealed?
      m.visibleToCharacterIds?.length?'Apenas heróis selecionados recebem esta luz.':'Só o mestre vê esta luz. Revele para iluminar a mesa.':
      !on?'Acenda para iluminar a cena.':weather==='rain'?'A chuva reduz o raio à metade.':weather==='mist'?'A bruma limita o raio a 6 m.':'Alcance desta luz após paredes e portas.'}</p>
    <label className="vl-radius">Raio<input type="range" min="1.5" max="30" step=".5" value={radius} onChange={e=>change({lightRadiusMeters:+e.target.value})}/>
      <input type="number" aria-label="Raio em metros" min="1.5" max="30" step=".5" key={radius} defaultValue={radius}
        onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{const v=Math.max(1.5,Math.min(30,+e.target.value||radius));e.currentTarget.value=String(v);if(v!==radius)change({lightRadiusMeters:v})}}/>m</label>
    <div className="vl-tints">{tints.map(([name,hex])=><button key={hex} aria-label={name} title={name} aria-pressed={hex===color}
      onClick={()=>change({lightColor:hex})} style={{color:hex}}><i/></button>)}
      <input type="color" aria-label="Cor personalizada" value={color} onChange={e=>change({lightColor:e.target.value})}/></div>
    <nav>{(['steady','flame','pulse'] as const).map((mode,i)=><button key={mode} aria-pressed={motion===mode}
      onClick={()=>change({lightMotion:mode})}>{['Fixa','Chama','Pulso'][i]}</button>)}</nav>
    <label><input type="checkbox" checked={!!lamp.lightScenery} onChange={e=>change({lightScenery:e.target.checked})}/>Ocultar ícone dos jogadores</label>
    {dirty&&<footer><button onClick={()=>edit({})}>Desfazer</button><button onClick={()=>{apply(draft);edit({})}}><Check size={15}/>Aplicar luz</button></footer>}
  </section>;
}
