import {strikeLooks,validLook} from '../shared/strikeHero';
import {foeLabels,type StrikeFoe} from '../shared/strikeFoe';
import {useEffect,useRef,useState} from 'react';
import {Crosshair, MoveUpRight, Target, Send, Feather, Clapperboard, CloudRain, Flame, History, Pause, Play, RotateCcw, Snowflake, Swords, WandSparkles, X, Zap} from 'lucide-react';
import type {PixelStrikeCue,TacticalMap} from '../shared/types';
import {STRIKE_DURATION as length,STRIKE_STILL} from '../shared/strikeTiming';
import {strikePlaces,strikeSetting} from '../shared/strikeSetting';
import {meleeScenes,strikeElements,strikeScenes} from '../shared/strikeScenes';
import {paintStrike} from './stage/pixelStage';

const weapons=[
  {shot:'bow',label:'Arco',Icon:Feather},
  {shot:'bolt',label:'Besta',Icon:Target},
  {shot:'shot',label:'Tiro',Icon:Crosshair},
  {shot:'throw',label:'Adaga',Icon:Send},
  {shot:'spear',label:'Lança',Icon:MoveUpRight},
] as const;
const styles=[
  {kind:'slash',label:'Investida',Icon:Swords},
  {kind:'arcane',label:'Projétil',Icon:WandSparkles},
  {kind:'fireball',label:'Chamas',Icon:Flame},
  {kind:'frost',label:'Gelo',Icon:Snowflake},
  {kind:'lightning',label:'Raio',Icon:Zap},
] as const;
const meleeLabel=(cue:PixelStrikeCue)=>meleeScenes.find(([key])=>key===cue.melee)?.[1];
const blades=strikeScenes[0][1].slice(1);
const weather={none:'Céu limpo',rain:'Chuva',mist:'Neblina',embers:'Brasas',snow:'Neve'};
const hours={none:'Crepúsculo',day:'Dia',dawn:'Alvorada',dusk:'Poente',night:'Noite',toxic:'Miasma',bloodmoon:'Lua de sangue'};

const reduced=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Viewer({cue}:{cue:PixelStrikeCue}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [ms,setMs]=useState(()=>reduced()?STRIKE_STILL:0);
  const [speed,setSpeed]=useState(1);
  const [playing,play]=useState(()=>!reduced());
  const clock=useRef(ms);
  function seek(to:number){
    clock.current=to;
    setMs(to);
  }
  useEffect(()=>{
    if(!playing)return;
    const start=performance.now(),offset=clock.current;
    let raf=0;
    function tick(now:number){
      const position=Math.min(length,offset+Math.max(0,now-start)*speed);
      if(position>=length){seek(length);play(false);return;}
      if(position-clock.current>=12)seek(position);
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[speed,playing]);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(ctx)paintStrike(ctx,ms,cue);
  },[cue,ms]);
  return <div className="v-screening">
    <canvas data-melee={cue.melee} data-look={cue.heroLook||'auto'} data-foe={cue.foe||'wraith'} width={224} height={104} ref={canvas} aria-label={meleeLabel(cue)??(validLook(cue.heroLook)?strikeLooks[cue.heroLook]:weapons.find(w=>w.shot===cue.shot)?.label??(cue.ranged?'Conjurador à distância':'Cavaleiro em investida'))}/>
    <div className="v-transport">
      <button aria-label={playing?'Pausar':ms>=length?'Rever':'Reproduzir'} onClick={()=>{
        if(ms>=length)seek(0);
        play(!playing);
      }}>{playing?<Pause/>:ms>=length?<RotateCcw/>:<Play/>}</button>
      <input aria-label="Instante da animação" type="range" min="0" max={length} value={Math.round(ms)}
        onChange={event=>{play(false);seek(Number(event.target.value));}}/>
      <button aria-pressed={speed===.4} title="Câmera lenta" onClick={()=>setSpeed(speed===1 ? .4 : 1)}>{speed===1?'1×':'0,4×'}</button>
    </div>
  </div>;
}

export function StrikeGallery({close,map,recent}:{close:()=>void;map?:TacticalMap;recent:PixelStrikeCue[]}){
  const [sample,setSample]=useState<PixelStrikeCue>(()=>recent[0]??{
    id:'demo',kind:'arcane',ranged:true,max:8,damage:6,...strikeSetting(map)
  });
  const [revision,revise]=useState(0);
  const change=(cue:PixelStrikeCue)=>{setSample(cue);revise(n=>n+1);};
  const customize=(patch:Partial<PixelStrikeCue>)=>change({...sample,...patch,id:'demo',max:8,damage:6});
  const selected=!sample.ranged?(blades.some(([,,s])=>s.kind===sample.kind)?undefined:'slash'):styles.some(s=>s.kind===sample.kind&&s.kind!=='slash')?sample.kind:'arcane';
  return <section className="v-gallery">
    <header><Clapperboard/>Teatro de golpes<button aria-label="Fechar" onClick={close}><X/></button></header>
    <div className="v-projection">
      <div>
        <Viewer key={revision} cue={sample}/>
        <div className="v-themes">
          {styles.map(({kind,label,Icon})=><button key={kind}
            aria-pressed={!sample.shot&&!sample.melee&&selected===kind}
            onClick={()=>customize({kind,ranged:kind!=='slash',shot:undefined,melee:undefined})}><Icon/>{label}</button>)}
          {weapons.map(({shot,label,Icon})=><button key={shot} aria-pressed={sample.shot===shot}
            onClick={()=>customize({kind:'arrow',ranged:true,shot,melee:undefined})}><Icon/>{label}</button>)}
        </div>
        <div className="v-blade-themes">
          <label><Swords size={14}/> Corpo a corpo
            <select value={sample.ranged?'ranged':sample.melee||'blade'} onChange={e=>{
              const melee=meleeScenes.find(([id])=>id===e.target.value)?.[0];
              customize({kind:sample.ranged?'slash':sample.kind,ranged:false,shot:undefined,melee});
            }}>
              <option disabled value="ranged">Escolher golpe</option>
              <option value="blade">Espada</option>
              {meleeScenes.map(([id,label])=><option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {blades.map(([id,label,style],i)=>{
            const Icon=[Flame,Snowflake,Zap][i];
            const active=!sample.ranged&&sample.kind===style.kind;
            return <button key={id}
            aria-pressed={active} title={active?'Remover elemento':label}
            onClick={()=>customize({...style,kind:active?'slash':style.kind,shot:undefined})}>
              <Icon size={14}/>{strikeElements[i][1]}</button>;
          })}
        </div>
        <div className="v-setting">
          <label>Clima<select value={sample.weather||'none'} onChange={e=>customize({weather:e.target.value as TacticalMap['weather']})}>
            {Object.entries(weather).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select></label>
          <label>Luz<select value={sample.timeOfDay||'none'} onChange={e=>customize({timeOfDay:e.target.value as TacticalMap['timeOfDay']})}>
            {Object.entries(hours).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select></label>
          <label>Cenário<select aria-label="Cenário da prévia" value={sample.place||'castle'} onChange={e=>customize({place:e.target.value as TacticalMap['themePreset']})}>
            {Object.entries(strikePlaces).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select></label>
          <label>Adversário<select value={sample.foe||'wraith'} onChange={e=>customize({foe:e.target.value as StrikeFoe})}>
            {Object.entries(foeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Traje<select value={sample.heroLook??''} onChange={e=>customize({heroLook:validLook(e.target.value)?e.target.value:undefined})}>
            <option value="">Por ataque</option>
            {Object.entries(strikeLooks).map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          {map&&<button title={map.name} onClick={()=>customize(strikeSetting(map))}><CloudRain/>Usar mapa</button>}
        </div>
      </div>
      <aside><strong><History/>Nesta sessão</strong>
        {!recent.length&&<p>Quando um ataque comum superar metade do dano máximo, você poderá rever a cena aqui.</p>}
        {recent.map((cue,i)=><button key={cue.id} aria-current={sample.id===cue.id} onClick={()=>change(cue)}>
          <span>{i===0?'Último golpe':meleeLabel(cue)??weapons.find(w=>w.shot===cue.shot)?.label??(cue.ranged?'À distância':blades.find(([,,s])=>s.kind===cue.kind)?.[1]??'Corpo a corpo')}<small>{foeLabels[cue.foe||'wraith']} · {strikePlaces[cue.place||'castle']}<br/>{hours[cue.timeOfDay||'none']} · {weather[cue.weather||'none']}</small></span>
          <b>{cue.damage}/{cue.max}</b>
        </button>)}
      </aside>
    </div>
    <footer>Prévia só para você · O clima da mesa e os resultados permanecem iguais.</footer>
  </section>;
}
