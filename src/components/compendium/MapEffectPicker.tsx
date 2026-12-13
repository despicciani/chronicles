import {useMemo,useState} from 'react';
import {ChevronLeft,ChevronRight,Map,Target,Wind,Shield,Repeat,Flame,Sun,Skull,Snowflake,AudioLines,FlaskConical,Zap,Eye,Heart,Feather,Swords,WandSparkles,Droplet,Crown} from 'lucide-react';
import type {AbilityDef,ProjectileVfxKind} from '../../shared/types';
import {abilityPreview} from '../../shared/abilityPreview';
import {Viewer} from '../StrikeGallery';
import type {PracticeResult} from '../stage/practiceMap';
import './map-effect-picker.css';

const effects={
  fireball:['Fogo',Flame,'#ff9b60'],frost:['Gelo',Snowflake,'#a7edff'],
  lightning:['Relâmpago',Zap,'#aecfff'],thunder:['Trovão',AudioLines,'#90b8ff'],
  radiant:['Luz radiante',Sun,'#ffdc85'],necrotic:['Necrótico',Skull,'#bc9aeb'],
  poison:['Veneno e ácido',FlaskConical,'#bdde77'],blood:['Sangue',Droplet,'#fa848a'],
  heal:['Cura',Heart,'#8fdfaf'],blessing:['Bênção',Crown,'#ffd582'],
  arcane:['Arcano',WandSparkles,'#c9abff'],curse:['Maldição',Eye,'#ff9ac4'],
  arrow:['Disparo',Feather,'#c3d8da'],slash:['Corpo a corpo',Swords,'#ecbd8e']
} as const satisfies Record<ProjectileVfxKind,readonly [string,typeof Map,string]>;
const options=Object.keys(effects) as ProjectileVfxKind[];
const outcomes=[['hit','Acerto',Target],['block','Bloqueio',Shield],['miss','Erro',Wind]] as const;

export function MapEffectPicker({ability,canEdit,onChange}:{
  ability:AbilityDef;canEdit:boolean;onChange:(kind?:ProjectileVfxKind)=>void;
}){
  const [sample,sampleEffect]=useState<ProjectileVfxKind>();
  const [result,setResult]=useState<PracticeResult>('hit');
  const [far,setFar]=useState(false);
  const [loop,setLoop]=useState(false);
  const [speed,setSpeed]=useState(1);
  const {cue,selected,effect,mode,canMiss}=useMemo(()=>abilityPreview(sample?{...ability,vfxKind:sample}:ability,far),[ability,far,sample]);
  function browse(step:number){
    const index=(options.indexOf(selected)+step+options.length)%options.length;
    sampleEffect(options[index]);
  }
  const practice=canMiss?result:'hit';
  const [name,Icon,tint]=effects[effect.kind]??effects.arcane;
  const label=name+(effect.impactKind?' · '+effects[effect.impactKind][0]:'');
  const identity=[sample,effect.kind,effect.impactKind,effect.shot,effect.melee,practice,loop].join('-');
  return <section className="map-trial" aria-label="Efeito no mapa">
    <div className="map-trial-choice">
      <label htmlFor="map-effect"><Map size={16}/> Efeito no mapa</label>
      <select id="map-effect" className="rpg-input w-full" disabled={!canEdit} value={ability.vfxKind??''}
        onChange={e=>{sampleEffect(undefined);onChange((e.target.value||undefined) as ProjectileVfxKind|undefined)}}>
        <option value="">Automático · {(effects[abilityPreview({...ability,vfxKind:undefined},far).selected]??effects.arcane)[0]}</option>
        {options.map(kind=><option key={kind} value={kind}>{effects[kind][0]}</option>)}
      </select>
      {mode==='mixed'&&<div className="trial-tabs" role="group" aria-label="Distância de ensaio">
        <button type="button" aria-pressed={!far} onClick={()=>setFar(false)}>Adjacente</button>
        <button type="button" aria-pressed={far} onClick={()=>setFar(true)}>À distância</button>
      </div>}
      <div className="trial-tabs" role="group" aria-label="Comparar sem salvar">
        <button type="button" aria-label="Efeito anterior" onClick={()=>browse(-1)}><ChevronLeft size={14}/></button>
        <span>{sample?effects[sample][0]:'Testar outros'}</span>
        <button type="button" aria-label="Próximo efeito" onClick={()=>browse(1)}><ChevronRight size={14}/></button>
      </div>
      {sample&&<div className="trial-tabs">
        {canEdit&&<button type="button" onClick={()=>{onChange(sample);sampleEffect(undefined)}}>Usar {effects[sample][0]}</button>}
        <button type="button" onClick={()=>sampleEffect(undefined)}>Voltar ao salvo</button>
      </div>}
      <strong style={{color:tint}} aria-live="polite"><Icon size={16}/>{label}</strong>
      <p>{selected!==effect.kind?'O alcance define o movimento. Ajuste em Uso e alcance.':
        ability.aoeShape?'Amostra em um alvo. A área segue o molde da habilidade.':
        'Ensaio privado. A cutscene é configurada à parte.'}</p>
    </div>
    <div className="map-trial-board">
      <Viewer key={identity} cue={cue} practice={practice} practiceLabel={label} loop={loop} rate={speed} onRate={setSpeed}/>
      <div className="trial-tabs" role="group" aria-label="Ensaio local">
        {canMiss&&outcomes.map(([key,text,Symbol])=><button key={key} type="button"
          aria-pressed={practice===key} onClick={()=>setResult(key)}><Symbol size={13}/>{text}</button>)}
        <button type="button" aria-label="Repetir ensaio" title="Repetir ensaio" aria-pressed={loop}
          onClick={()=>setLoop(!loop)}><Repeat size={14}/>{!canMiss&&'Repetir ensaio'}</button>
      </div>
    </div>
  </section>;
}
