import {strikeLooks,validLook} from '../shared/strikeHero';
import {foeLabels,type StrikeFoe} from '../shared/strikeFoe';
import {useEffect,useRef,useState} from 'react';
import {Sun,Droplet,Eye,FlaskConical,Skull,AudioLines,Crosshair, MoveUpRight, Target, Send, Feather, Clapperboard, CloudRain, Flame, History, Pause, Play, RotateCcw, Snowflake, Swords, WandSparkles, X, Zap} from 'lucide-react';
import type {PixelStrikeCue,TacticalMap} from '../shared/types';
import {STRIKE_DURATION as length,STRIKE_STILL} from '../shared/strikeTiming';
import {strikePlaces,strikeSetting} from '../shared/strikeSetting';
import {meleeScenes,spellScenes,strikeElements,strikeScenes} from '../shared/strikeScenes';
import {paintStrike} from './stage/pixelStage';

const weapons=[
  {shot:'bow',label:'Arco',Icon:Feather},
  {shot:'bolt',label:'Besta',Icon:Target},
  {shot:'shot',label:'Tiro',Icon:Crosshair},
  {shot:'throw',label:'Adaga',Icon:Send},
  {shot:'spear',label:'Lança',Icon:MoveUpRight},
] as const;
const schools={
  arcane:[WandSparkles,'#79e2dc'],fireball:[Flame,'#f79c67'],frost:[Snowflake,'#9cd8ff'],
  lightning:[Zap,'#cbb4fc'],thunder:[AudioLines,'#90c4fc'],poison:[FlaskConical,'#bedc81'],
  necrotic:[Skull,'#b597df'],radiant:[Sun,'#ffd472'],curse:[Eye,'#f297db'],blood:[Droplet,'#ef7884']
} as const;
const categories=[
  ['melee','Corpo a corpo',Swords],['shot','À distância',Target],['magic','Magia',WandSparkles]
] as const;
type Category=typeof categories[number][0];
const category=(cue:PixelStrikeCue):Category=>cue.shot?'shot':cue.ranged?'magic':'melee';
const spellName=(cue:PixelStrikeCue)=>spellScenes.find(([key])=>key===cue.kind)?.[1];
const meleeLabel=(cue:PixelStrikeCue)=>meleeScenes.find(([key])=>key===cue.melee)?.[1];
const blades=strikeScenes[0][1].slice(1);
const weather={none:'Céu limpo',rain:'Chuva',mist:'Neblina',embers:'Brasas',snow:'Neve'};
const hours={none:'Crepúsculo',day:'Dia',dawn:'Alvorada',dusk:'Poente',night:'Noite',toxic:'Miasma',bloodmoon:'Lua de sangue'};

export function sceneName(cue:PixelStrikeCue){
  const shot=weapons.find(w=>w.shot===cue.shot);
  if(shot)return shot.label;
  if(cue.ranged)return spellName(cue)??'Projétil arcano';
  const element=strikeElements.find(([kind])=>kind===cue.kind)?.[1]??spellName(cue);
  return [meleeLabel(cue)??'Espada',element].filter(Boolean).join(' · ');
}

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
    <canvas data-kind={cue.kind} data-melee={cue.melee} data-look={cue.heroLook||'auto'} data-foe={cue.foe||'wraith'} width={224} height={104} ref={canvas} aria-label={meleeLabel(cue)??(validLook(cue.heroLook)?strikeLooks[cue.heroLook]:weapons.find(w=>w.shot===cue.shot)?.label??(cue.ranged?sceneName(cue):'Cavaleiro em investida'))}/>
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
  function change(cue:PixelStrikeCue){
    const {kind,ranged,shot,melee}=sample;
    last.current[category(sample)]={kind,ranged,shot,melee};
    setSample(cue);
    revise(n=>n+1);
  }
  const customize=(patch:Partial<PixelStrikeCue>)=>change({...sample,...patch,id:'demo',max:8,damage:6});
  const current=category(sample);
  const last=useRef<Record<Category,Pick<PixelStrikeCue,'kind'|'ranged'|'shot'|'melee'>>>({
    melee:{kind:'slash',ranged:false},magic:{kind:'arcane',ranged:true},shot:{kind:'arrow',ranged:true,shot:'bow'}
  });
  function choose(group:Category){
    if(group===current)return;
    customize({shot:undefined,melee:undefined,...last.current[group]});
  }
  return <section className="v-gallery">
    <header><Clapperboard/>Teatro de golpes<button aria-label="Fechar" onClick={close}><X/></button></header>
    <div className="v-projection">
      <div>
        <Viewer key={revision} cue={sample}/>
        <div role="group" aria-label="Tipo de golpe" className="v-schools">
          {categories.map(([key,title,Icon])=><button key={key} data-group={key} aria-pressed={key===current}
            onClick={()=>choose(key)}><Icon/>{title}</button>)}
        </div>
        {current==='magic'&&<div className="v-themes v-magic">
          {spellScenes.map(([key,label,style])=>{
            const [Icon,tint]=schools[key];
            return <button key={key} data-spell={key} title={label} aria-label={label} aria-pressed={sample.kind===key}
              onClick={()=>customize({...style,shot:undefined,melee:undefined})}><Icon color={tint}/>{key==='arcane'?'Arcano':key==='necrotic'?'Necrótico':key==='radiant'?'Radiante':label}</button>;
          })}
        </div>}
        {current==='shot'&&<div className="v-themes">
          {weapons.map(({shot,label,Icon})=><button key={shot} data-shot={shot} aria-pressed={sample.shot===shot}
            onClick={()=>customize({kind:'arrow',ranged:true,shot,melee:undefined})}><Icon/>{label}</button>)}
        </div>}
        {current==='melee'&&<div className="v-blade-themes">
          <label><Swords size={14}/> Movimento
            <select value={sample.melee||'blade'} onChange={e=>{
              const melee=meleeScenes.find(([id])=>id===e.target.value)?.[0];
              customize({melee});
            }}>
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
        </div>}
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
          <span>{i===0?'Último golpe':sceneName(cue)}<small>{i===0&&<>{sceneName(cue)}<br/></>}{foeLabels[cue.foe||'wraith']} · {strikePlaces[cue.place||'castle']}<br/>{hours[cue.timeOfDay||'none']} · {weather[cue.weather||'none']}</small></span>
          <b>{cue.damage}/{cue.max}</b>
        </button>)}
      </aside>
    </div>
    <footer>Prévia só para você · O clima da mesa e os resultados permanecem iguais.</footer>
  </section>;
}
