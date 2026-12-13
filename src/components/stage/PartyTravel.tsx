import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Bookmark,Check,Compass,Footprints,MapPin,Trash2,Users,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {planTravel,travelers,radarTravelers} from '../../shared/partyTravel';
import {getEffectiveTerrainCells} from '../../shared/rulesEngine';
import type {TacticalMap,TravelCommand} from '../../shared/types';
import {TokenPortrait} from '../TokenPortrait';
import {FormationBook} from './FormationBook';
import {rotateFormation,shiftFormation} from './travelFormations';
import './travel.css';

type Passage=TravelCommand['passage'];
type Route={destination:string;heroId?:string;passage?:Passage};
export function prepareCrossing(sourceId:string,markerId:string,destination:string){
  window.dispatchEvent(new CustomEvent<Route>('vigilia:travel',{detail:{destination,passage:{sourceId,markerId}}}));
}
type Point=TravelCommand['anchor'];
type Gate=Point & {name:string};
function gatesFor(key:string,map:TacticalMap):Gate[]{
  try {
    const list=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(list)?list.filter(p=>typeof p?.name==='string' && Number.isInteger(p.x) && Number.isInteger(p.y)
      && p.x>=0 && p.y>=0 && p.x<map.gridWidth && p.y<map.gridHeight):[];
  } catch {return [];}
}

export function PartyTravel(){
  const [target,setTarget]=useState<Route>();
  useEffect(()=>{
    const open=(e:Event)=>{
      const detail=(e as CustomEvent<string|Route>).detail;
      setTarget(typeof detail==='object'&&detail?detail:{destination:detail||'auto'});
    };
    window.addEventListener('vigilia:travel',open);
    return ()=>window.removeEventListener('vigilia:travel',open);
  },[]);
  return target?<TravelDialog passage={target.passage} initial={target.destination} heroId={target.heroId} close={()=>setTarget(undefined)}/>:null;
}

function TravelDialog({initial,heroId,close,passage}:{passage?:Passage;initial:string;heroId?:string;close:()=>void}){
  const {campaign}=useCampaignFields('campaign');
  const maps=campaign.maps.filter(m=>passage?m.id===initial:m.mode==='tactical');
  const [id,setId]=useState(()=>heroId||passage?initial:maps.find(m=>m.id===initial)?.id ||
    maps.find(m=>m.id!==campaign.activeMapId && travelers(campaign,m.id).length)?.id || maps[0]?.id);
  const map=maps.find(m=>m.id===id);
  const ref=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  useLayoutEffect(()=>{
    const el=ref.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={ref} data-modal-overlay="true" className="v-voyage" aria-label={heroId?"Chegada do herói":"Viagem do grupo"}
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <header><Compass size={29}/><div><small>Atlas da campanha</small><h2>{passage?"Travessia secreta":heroId?"Chegada do herói":"Viagem do grupo"}</h2></div>
      {heroId||passage?<div className="v-solo-map"><small>Destino</small><strong>{map?.name}</strong></div>:<label>Destino<select disabled={busy} value={map?.id||''} onChange={e=>setId(e.target.value)}>
        {!map&&<option value="">Escolha um mapa tático</option>}
        {maps.map(m=><option key={m.id} value={m.id}>{m.name}{m.id===campaign.activeMapId?' · Aberto':''}</option>)}
      </select></label>}
      <button aria-label="Fechar viagem" disabled={busy} onClick={close}><X size={19}/></button>
    </header>
    {map?<TravelPlan passage={passage} heroId={heroId} key={JSON.stringify([campaign.id,id])} map={map} busy={busy} setBusy={setBusy} close={close}/>
      :<p>Escolha ou crie um mapa tático para posicionar as miniaturas.</p>}
  </dialog>;
}

function TravelPlan({map,heroId,busy,setBusy,close,passage}:{passage?:Passage;heroId?:string;map:TacticalMap;busy:boolean;setBusy:(v:boolean)=>void;close:()=>void}){
  const {campaign:c,resolveAssetUrl,runGmCommand,showTacticalAlert}=useCampaignFields('campaign','resolveAssetUrl','runGmCommand','showTacticalAlert');
  const choices=useMemo(()=>heroId?radarTravelers(c,map.id,heroId):travelers(c,map.id).filter(p=>!passage||p.map.id===passage.sourceId),[c,map.id,heroId,passage]);
  const [ids,setIds]=useState(()=>choices.map(p=>p.hero.id));
  const w=map.gridWidth,h=map.gridHeight;
  const gate=passage&&c.maps.find(m=>m.id===passage.sourceId)?.gmMarkers?.find(p=>p.id===passage.markerId);
  const exit=gate&&map.gmMarkers?.find(p=>p.id===gate.targetMarkerId);
  const [anchor,move]=useState({x:exit?.x??(passage?Math.min(2,w-1):Math.floor(w/2)),y:exit?.y??(passage?Math.min(2,h-1):Math.floor(h/2))});
  const [error,setError]=useState('');
  const [avoid,setAvoid]=useState(true);
  const surfaces=Object.entries(map.elementalSurfaces||{});
  const colors={water:'#357699',acid:'#8cc76b',fire:'#ee6b3c',ice:'#9fd9ef'};
  const names={water:'Água',acid:'Ácido',fire:'Fogo',ice:'Gelo'};
  const [follow,setFollow]=useState<boolean>();
  const key='vigilia:gates:'+JSON.stringify([c.id,map.id]);
  const [gates,setGates]=useState(()=>gatesFor(key,map));
  const [name,setName]=useState('');
  const [editing,edit]=useState(false);
  function store(next:Gate[]){
    try{localStorage.setItem(key,JSON.stringify(next));setGates(next);setName('');edit(false);setError('');}
    catch{setError('O perfil local não conseguiu salvar a entrada.');}
  }
  const view=heroId?'radar':(follow??(ids.length===choices.length && (!passage||ids.length===travelers(c,map.id).length) && c.settings.mapViewMode!=='token-map'))?'follow-gm':'token-map';
  const [formation,reserve]=useState<NonNullable<TravelCommand['formation']>>([]);
  const [linked,link]=useState(false);
  const [selected,select]=useState('');
  const [cursor,aim]=useState<Point>();
  const [conflict,warn]=useState('');
  const preview=useMemo(()=>{
    try{return {plan:planTravel(c,map.id,ids,anchor,view,avoid,formation,passage)};}
    catch(e){return {reason:(e as Error).message};}
  },[c,map.id,ids,anchor,view,avoid,formation,passage]);
  const plan=preview.plan;
  const party=choices.filter(p=>ids.includes(p.hero.id));
  const hazards=plan?.placed.flatMap(t=>{
    if((t.elevationMeters||0)>0)return [];
    const seen=new Set<string>();
    for(let x=t.x;x<t.x+t.size;x++)for(let y=t.y;y<t.y+t.size;y++){
      const kind=map.elementalSurfaces?.[x+','+y];
      if(kind&&kind!=='water')seen.add(names[kind]);
    }
    return seen.size?[t.name+' · '+[...seen].join(', ')]:[];
  });
  const encounter=map.id===c.activeMapId?c.combat:c.pausedMapCombats?.[map.id];
  const terrain=useMemo(()=>Object.entries(getEffectiveTerrainCells(map)).map(([pos,kind])=>{
    const [x,y]=pos.split(',').map(Number);
    return <rect key={pos} x={x} y={y} width={1} height={1} fill={kind==='wall'?'#867765':kind==='cover'?'#896940':'#435844'}/>;
  }),[map]);
  const chosen=party.find(p=>p.hero.id===selected);
  const fixed=formation.find(p=>p.heroId===selected);
  const position=selected?(cursor??fixed??plan?.placed[party.findIndex(p=>p.hero.id===selected)]??anchor):anchor;
  function choose(id:string){
    select(id);aim(undefined);warn('');setError('');
  }
  function jump(p:Point){
    setError('');
    const point={x:p.x,y:p.y};
    if(!selected){
      if(linked)reserve(shiftFormation(formation,anchor,point));
      move(point);return;
    }
    const next=[...formation.filter(f=>f.heroId!==selected),{...point,heroId:selected}];
    try{
      planTravel(c,map.id,ids,anchor,view,avoid,next,passage);
      reserve(next);warn('');aim(undefined);
    }catch(e){aim(point);warn((e as Error).message);}
  }
  function toggle(id:string){
    choose('');
    const kept=formation.filter(f=>f.heroId!==id);
    if(!kept.length)link(false);
    reserve(kept);
    setIds(ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);
  }
  async function go(){
    if(!plan||busy||conflict||cursor)return;
    setBusy(true);
    try{
      await runGmCommand(plan.command);
      showTacticalAlert(map.name+' · '+(party.length===1?party[0].hero.name:party.length+' heróis chegaram'));
      close();
    }catch(e){setError(e instanceof Error?e.message:'Confira a conexão.');}
    finally{setBusy(false);}
  }
  return <>
    <fieldset disabled={busy}>
      <aside>
        {!heroId&&<div><Users size={16}/> Viajantes · {party.length}/{choices.length}
          {!!choices.length&&<button onClick={()=>{choose('');link(false);reserve([]);setIds(ids.length===choices.length?[]:choices.map(p=>p.hero.id));}}>
            {ids.length===choices.length?'Limpar':'Todos'}</button>}</div>}
        {!choices.length&&heroId&&<p>O herói já chegou ou saiu da mesa. Confira o radar.</p>}
        {!choices.length&&!heroId&&<p>Nenhum herói disponível em outro mapa. Escolha outro destino ou coloque os heróis na mesa.</p>}
        {!heroId&&!!party.length&&<FormationBook campaignId={c.id} ids={ids} anchor={anchor}
          command={conflict||cursor?undefined:plan?.command} count={formation.length} linked={linked} link={link}
          apply={spots=>{choose('');reserve(spots);link(true)}}
          reset={()=>{choose('');reserve([]);link(false)}}
          rotate={()=>{choose('');reserve(rotateFormation(formation,anchor,new Map(party.map(p=>[p.hero.id,p.token.size]))))}}/>}
        {choices.map(({hero,map:source,token,copies})=>{
          const i=party.findIndex(p=>p.hero.id===hero.id);
          const spot=formation.find(p=>p.heroId===hero.id);
          if(heroId)return <div key={hero.id} className="v-passenger v-solo-hero">
            <TokenPortrait name={hero.name} imageUrl={hero.portraitUrl||token.imageUrl} sizePx={46}
              frameStyle={hero.tokenFrameStyle} playerColor={hero.playerColor}/>
            <div>{hero.name}<small>{source?.name??'Nova miniatura'}</small></div>
          </div>;
          return <button className="v-passenger" aria-pressed={i>=0} key={hero.id} onClick={()=>toggle(hero.id)}>
            <b style={{borderColor:token.color}}>{i>=0?i+1:'–'}</b>
            <span>{hero.name}<small>{spot?'Fixado · '+(spot.x+1)+', '+(spot.y+1)+' · ':''}{source?.name??'Nova miniatura'}{copies>1?' · '+copies+' cópias':''}</small></span>
            {i>=0&&<Check size={16}/>}
          </button>;
        })}
        {!heroId&&party.length>0&&<section className="v-formation">
          <label>Posicionar<select value={selected} onChange={e=>choose(e.target.value)}>
            <option value="">Grupo · automático</option>
            {party.map(({hero},i)=><option key={hero.id} value={hero.id}>{i+1} · {hero.name}</option>)}
          </select></label>
          {fixed&&<button type="button" onClick={()=>{if(formation.length===1)link(false);reserve(formation.filter(p=>p!==fixed));choose('')}}>Soltar posição</button>}
          {!!formation.length&&<button type="button" onClick={()=>{link(false);reserve([]);choose('')}}>Reagrupar todos</button>}
          <p>{selected?(chosen&&chosen.token.size>1?'Marque o canto superior esquerdo da miniatura.':'Escolha uma casa. As posições fixas ficam em azul.'):formation.length&&linked?'Mova o ponto de entrada para levar a formação junto.':formation.length?'Mover a entrada só altera as posições automáticas.':'Escolha um herói para fixar sua posição no mapa.'}</p>
        </section>}
        {party.some(p=>p.copies>1)&&<p className="v-voyage-warning">As cópias de cada viajante nos outros mapas serão reunidas em uma miniatura. Vale a da origem indicada.</p>}
        {heroId&&plan&&<div className="v-landing">
          <MapPin size={16}/> Casa de chegada · {plan.placed[0].x+1}, {plan.placed[0].y+1}
        </div>}
        {heroId&&plan&&(plan.placed[0].x!==anchor.x||plan.placed[0].y!==anchor.y)&&<p>{avoid&&surfaces.some(([cell,kind])=>cell===anchor.x+','+anchor.y&&kind!=='water')?'Há uma superfície perigosa no ponto marcado.':'O ponto marcado está indisponível.'} A miniatura dourada indica a casa livre mais próxima.</p>}
      </aside>
      <section>
        <div><MapPin size={16}/> {selected?'Herói '+(party.findIndex(p=>p.hero.id===selected)+1):'Ponto marcado'} · {position.x+1}, {position.y+1}
          <button disabled={!!selected} onClick={()=>edit(!editing)}><Bookmark size={14}/>{editing?'Cancelar':'Guardar entrada'}</button></div>
        {editing&&!selected&&<form onSubmit={e=>{e.preventDefault();if(name.trim())store([...gates.filter(g=>g.name!==name.trim()),{...anchor,name:name.trim()}]);}}>
          <input autoFocus maxLength={40} placeholder="Portão norte" aria-label="Nome da entrada local" value={name} onChange={e=>setName(e.target.value)}/>
          <button disabled={!name.trim()}>{gates.some(g=>g.name===name.trim())?'Substituir':'Salvar neste PC'}</button>
        </form>}
        {!!surfaces.length&&<label className="v-ground"><input type="checkbox" checked={avoid} onChange={e=>{setAvoid(e.target.checked);choose(selected)}}/> Evitar fogo, gelo e ácido</label>}
        <div className="v-chart" data-biome={map.themePreset}>
          <svg viewBox={'0 0 '+w+' '+h} style={{aspectRatio:w+'/'+h}} tabIndex={0} role="group" aria-label="Ponto de chegada. Clique ou use as setas."
            onKeyDown={e=>{
              if(!busy&&selected&&e.key==='Enter'){e.preventDefault();jump(position);return;}
              if(busy||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
              e.preventDefault();
              (selected?aim:jump)({x:Math.max(0,Math.min(w-1,position.x+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))),
                y:Math.max(0,Math.min(h-1,position.y+Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')))});
            }}
            onClick={e=>{
              if(busy)return;
              const matrix=e.currentTarget.getScreenCTM();
              if(!matrix)return;
              const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
              if(point.x>=0&&point.y>=0&&point.x<w&&point.y<h)jump({x:Math.floor(point.x),y:Math.floor(point.y)});
            }}>
            <defs><pattern id="v-voyage-grid" width="1" height="1" patternUnits="userSpaceOnUse">
              <path d="M0 1V0H1" fill="none" stroke="#ead2a1" strokeWidth=".04" opacity=".5"/></pattern></defs>
            <rect width={w} height={h} fill="var(--sea,#192428)"/>
            {!map.backgroundUrl&&<g opacity=".18" fill="none" stroke="#c2b184" strokeWidth=".035">
              {[.15,.26,.37].map(n=><rect key={n} x={n} y={n} width={w-2*n} height={h-2*n}/>)}
              <g transform={'translate('+(w-2.5)+' 2.5)'}>
                <circle r="1.38"/><circle r="1.18"/>
                {[0,45,90,135,180,225,270,315].map(a=><path key={a} transform={'rotate('+a+')'} d={a%90?'M-.18 -.3L0 -1 .18 -.3':'M-.22 -.25L0 -1.85 .22 -.25Z M0 -1.85V0'}/>)}
              </g>
            </g>}
            {map.backgroundUrl&&<image width={w} height={h} opacity=".72" href={resolveAssetUrl(map.backgroundUrl)} preserveAspectRatio="none"/>}
            {terrain}
            {surfaces.map(([cell,kind])=>{
              const [x,y]=cell.split(',').map(Number);
              return <rect key={cell} width="1" height="1" x={x} y={y} fill={colors[kind]} fillOpacity=".76"><title>{names[kind]}</title></rect>;
            })}
            <rect width={w} height={h} fill="url(#v-voyage-grid)"/>
            {(plan?.destinationMap||map).tokens.map(t=><circle key={t.id} cx={t.x+t.size/2} cy={t.y+t.size/2}
              r={.4*t.size} fill="#111214" stroke={t.color} strokeWidth=".08" strokeDasharray={t.isHidden?'.2 .1':undefined}>
              <title>{t.name}</title></circle>)}
            {!plan&&formation.map(p=>{
              const i=party.findIndex(member=>member.hero.id===p.heroId);
              if(i<0)return null;
              const size=party[i].token.size||1;
              return <g key={p.heroId} transform={'translate('+p.x+' '+p.y+')'}>
                <rect width={size} height={size} fill="#70271d88" stroke="#ffa996" strokeWidth=".07" strokeDasharray=".16 .08"/>
                <text textAnchor="middle" x={size/2} y={.7*size} style={{fontSize:(.57*size)+'px',fill:'#ffdbd0'}}>{i+1}</text>
              </g>
            })}
            {plan?.placed.map((t,i)=><g key={t.id} transform={'translate('+(t.x+t.size/2)+' '+(t.y+t.size/2)+')'}>
              <title>{t.name}</title>
              <circle r={.45*t.size} fill={formation.some(p=>p.heroId===party[i].hero.id)?"#8dd8ed":"#fae3a8"} stroke="#311e0a" strokeWidth=".08"/>
              <text textAnchor="middle" y={.19*t.size} style={{fontSize:(.57*t.size)+'px',fontWeight:800,fill:'#191715'}}>{i+1}</text>
            </g>)}
            <rect x={position.x} y={position.y} width={chosen?.token.size||1} height={chosen?.token.size||1} fill="none" stroke={conflict?"#ff9173":"#70e5de"} strokeWidth=".09"/>
          </svg>
        </div>
        <p>{selected?'Clique para fixar ou mova com as setas e pressione Enter.':'Clique ou use as setas para marcar a chegada. Os números indicam as casas de cada herói.'}</p>
        <nav>
          {exit&&<button onClick={()=>{choose('');move({x:exit.x,y:exit.y})}}><MapPin size={14}/>{exit.title||'Saída'}</button>}
          {gates.map(g=><span key={g.name}><button onClick={()=>jump(g)}><Bookmark size={13}/>{g.name}</button>
            <button aria-label={'Excluir entrada '+g.name} onClick={()=>store(gates.filter(p=>p!==g))}><Trash2 size={13}/></button></span>)}
          {!!map.gmMarkers?.length&&<select aria-label="Ir a uma marca do mapa" value="" onChange={e=>{const p=map.gmMarkers?.find(m=>m.id===e.target.value);if(p)jump(p);}}>
            <option value="">Usar marca do mapa</option>{map.gmMarkers.map(m=><option key={m.id} value={m.id}>{m.title||m.kind}</option>)}
          </select>}
        </nav>
      </section>
    </fieldset>
    <footer>
      <div>{heroId?<><strong>O mestre permanece no mapa atual.</strong>
        <p>Cada jogador acompanha a própria miniatura.</p></>:<><label><input disabled={busy} type="checkbox" checked={view==='follow-gm'} onChange={e=>setFollow(e.target.checked)}/> Mostrar o destino a todos</label>
        <p>{view==='follow-gm'?'Todos seguem o mestre, inclusive quem ficar para trás.':'O mestre vai ao destino. Cada jogador acompanha o próprio token.'}</p></>}
        {!!hazards?.length&&<p className="v-voyage-warning">Superfície na chegada · {hazards.join(' / ')}</p>}
        {encounter?.active&&<p className="v-voyage-warning">Combate no destino · os viajantes entram na iniciativa.</p>}
        {!plan&&formation.length>0&&<p>Confira a formação. Mova a formação ou reagrupe os heróis.</p>}
        {(conflict||error||preview.reason)&&<p role="alert">{conflict||error||preview.reason}</p>}
      </div>
      <button className="v-embark" disabled={busy||!plan||!!cursor||!!conflict} onClick={go}><Footprints size={18}/>{busy?'A caminho…':heroId?'Confirmar chegada':'Viajar com '+party.length}</button>
    </footer>
  </>;
}
