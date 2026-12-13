import { useMemo, useLayoutEffect, useEffect, useRef, useState } from 'react';
import {RuleDesk,showRule} from './RuleDesk';
import {RuleReference,RuleMark,ruleIndex,ruleKind,type Rule} from './RuleReference';
import {restoreTablePanels} from './DraggablePanel';
import {PackDelivery} from './PackDelivery';
import {PartyTravel} from './stage/PartyTravel';
import { Star, PanelsTopLeft, Archive, Package, MapPin, Clapperboard, Hourglass, Minus, Plus, BookOpen, CloudRain, Compass, Dices, Eye, Feather, Moon, Search, Sparkles, Sun, User, X, type LucideIcon } from 'lucide-react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import {readBookmarks,tableSearch} from '../utils/tableSearch';
import { searchText } from '../utils/searchText';
import type { ActiveModalType } from './TopHeader';
import { volumes } from './GrimoireNavigation';
import { Director, LiveScene } from './Interlude';
import { FieldBook, QuestCompass } from './FieldBook';

import { StrikeGallery } from './StrikeGallery';
import {openDeployment} from '../services/deployment';
import { Journey } from './Journey';
import './vigilia.css';

const moods = [
  { title:'Vigília sob chuva', weather:'rain', timeOfDay:'night', Icon:CloudRain },
  { title:'Manhã de neblina', weather:'mist', timeOfDay:'dawn', Icon:Sun },
  { title:'Eclipse de cinzas', weather:'embers', timeOfDay:'bloodmoon', Icon:Sparkles },
  { title:'Neve ao anoitecer', weather:'snow', timeOfDay:'dusk', Icon:Moon },
  { title:'Céu limpo', weather:'none', timeOfDay:'none', Icon:Sun },
] as const;
type Action = { rule?:string; bookmark?:string; title:string; hint:string; Icon:LucideIcon; run?:()=>void; detail?:string };
type Props = { open:(id:ActiveModalType)=>void; chronicle:()=>void; blocked:boolean };

export function Vigil({open, chronicle, blocked}: Props) {
  const {campaign,role,myPlayerId,activeCharacterId,myCharacter,strikeReels,sceneView,runGmCommand,updateCampaign,viewedMapId,quickRollFormula,showTacticalAlert} =
    useCampaignFields('campaign','role','myPlayerId','activeCharacterId','myCharacter','strikeReels','sceneView','runGmCommand','updateCampaign','viewedMapId','quickRollFormula','showTacticalAlert');
  const [objective,setObjective]=useState<string>();
  const [memory,setMemory]=useState<string>();
  const [mode,setMode] = useState<'index'|'director'|'clock'|'journey'|'evidence'|'gallery'|'recap'|null>(null);
  const [clockTitle,setClockTitle] = useState('');
  const [steps,setSteps] = useState(6);
  const [focus,setFocus] = useState(false);
  const [query,setQuery] = useState('');
  const [cursor,setCursor] = useState(0);
  const [page,setPage] = useState<Action>();
  const [trail,setTrail]=useState<string[]>([]);
  function back(){
    if(trail.length)setTrail(stack=>stack.slice(0,-1));
    else setPage(undefined);
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const gm = role==='gm';
  const bookmarkKey=JSON.stringify(['vigilia:bookmarks',campaign.id,role,myPlayerId]);
  const [saved,setSaved]=useState(()=>({key:bookmarkKey,ids:readBookmarks(bookmarkKey)}));
  const pins=saved.key===bookmarkKey?saved.ids:readBookmarks(bookmarkKey);
  function toggleBookmark(action?:Pick<Action,"bookmark">){
    const id=action?.bookmark;
    if(!id)return;
    const ids=pins.includes(id)?pins.filter(key=>key!==id):[id,...pins];
    setSaved({key:bookmarkKey,ids});
    try{localStorage.setItem(bookmarkKey,JSON.stringify(ids));}
    catch{showTacticalAlert('Favoritos disponíveis apenas até fechar o jogo.');}
    setCursor(0);
    input.current?.focus();
  }
  const map = campaign.maps.find(m=>m.id===viewedMapId);
  const clock = campaign.storyClocks?.find(c=>c.mapId===map?.id);
  useLayoutEffect(()=>{
    const dock=document.querySelector('.hud-dock-shell');
    const controls=document.querySelector<HTMLElement>('.v-map-controls');
    const bar=dock?.querySelector('.action-dock');
    const fold=dock?.querySelector('.dock-fold');
    const measure=()=>{
      const shell=dock?.getBoundingClientRect();
      if(shell)document.body.style.setProperty('--v-dock-height',shell.height+'px');
      if(!controls)return;
      const title=controls.querySelector<HTMLElement>('.v-map-title');
      if(title&&shell){
        const row=controls.getBoundingClientRect();
        const room=Math.floor(shell.left-row.right+title.getBoundingClientRect().width-12);
        title.style.maxWidth=(room>=80?Math.min(room,140):140)+'px';
      }
      const row=controls.getBoundingClientRect();
      document.body.style.setProperty('--v-controls-width', Math.ceil(row.width)+'px');
      document.body.style.setProperty('--v-controls-height',row.height+'px');
      const anchor=(bar?.getClientRects().length?bar:fold)?.getBoundingClientRect();
      if(shell&&anchor?.height&&row.right+10<=shell.left){
        const bottom=window.innerHeight-(anchor.top+anchor.bottom+row.height)/2;
        controls.style.setProperty('--map-row-bottom',Math.max(10,Math.round(bottom))+'px');
      }else controls.style.removeProperty('--map-row-bottom');
    };
    const observer=new ResizeObserver(measure);
    for(const element of [dock,controls,bar,fold])if(element)observer.observe(element);
    window.addEventListener('resize',measure);
    measure();
    return ()=>{
      observer.disconnect();
      window.removeEventListener('resize',measure);
      controls?.style.removeProperty('--map-row-bottom');
      document.body.style.removeProperty('--v-dock-height');
      document.body.style.removeProperty('--v-controls-height');
      document.body.style.removeProperty('--v-controls-width');
    };
  },[role,myCharacter?.id,viewedMapId]);
  function close() {
    dialog.current?.close();
    setMode(null);
    setTrail([]);
    setQuery('');
    setPage(undefined);
    setCursor(0);
  }
  useEffect(()=>{
    if (mode) {
      dialog.current?.showModal();
      input.current?.focus();
    }
  },[mode,page]);
  useEffect(()=>{
    if (blocked || sceneView) { close(); setFocus(false); }
  },[blocked,sceneView?.id]);
  useEffect(()=>{
    if (campaign.combat.active) setFocus(false);
  },[campaign.combat.active]);
  useEffect(()=>{
    const keydown=(event:KeyboardEvent)=>{
      if (mode) {
        if (event.key==='Escape') {
          event.preventDefault();
          event.stopPropagation();
          if (page) back(); else close();
        }
        return;
      }
      if (event.key==='Escape' && focus) {setFocus(false);return;}
      if (blocked || document.querySelector('[data-prompt-dialog="true"],[data-modal-overlay="true"]')) return;
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,[contenteditable=true]')) return;
      if (event.ctrlKey && event.key.toLowerCase()==='k') {
        event.preventDefault();
        event.stopPropagation();
        setMode('index');
      }
    };
    const summon=()=>{ if (!blocked) setMode('index'); };
    window.addEventListener('keydown',keydown,true);
    window.addEventListener('vigilia:open',summon);
    return ()=>{window.removeEventListener('keydown',keydown,true);window.removeEventListener('vigilia:open',summon);};
  },[mode,blocked,focus,page,trail]);
  useEffect(()=>{
    document.body.classList.toggle('v-focus',focus);
    return ()=>document.body.classList.remove('v-focus');
  },[focus]);
  useEffect(()=>{dialog.current?.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'});},[cursor,query,page]);
  function choose(action?:Action) {
    if (!action) return;
    if (action.rule||action.detail!==undefined) {setPage(action);return;}
    close();
    action.run?.();
  }
  const rules=useMemo(()=>{
    if(mode!=='index')return new Map<string,Rule>();
    return ruleIndex(campaign.compendium,gm,gm?undefined:myCharacter);
  },[mode,campaign.compendium,gm,myCharacter]);
  const ruleId=trail[trail.length-1]||page?.rule;
  function results() {
    const list:Action[]=[];
    if (gm && map) list.push({bookmark:'clock',title:clock?'Gerenciar relógio':'Relógio de tensão',hint:'Progresso compartilhado neste mapa',Icon:Hourglass,run:()=>setMode('clock')});
    if (gm) list.push({bookmark:'director',title:'Direção de cena',hint:'Narração, arte e votação secreta',Icon:Feather,run:()=>setMode('director')});
    if (gm && map) list.push({bookmark:'cues',title:'Lembretes de cena',hint:'Marcar no mapa · só o mestre',Icon:Compass,run:()=>window.dispatchEvent(new Event('vigilia:cues'))});
    const journal=(id?:string)=>{setObjective(undefined);setMemory(id);setMode('journey');};
    const sender=gm?(campaign.characters.find(h=>h.id===activeCharacterId)||campaign.characters[0]):myCharacter;
    if(sender)list.push({bookmark:'delivery',title:'Entregar itens e ouro',hint:'Mochila · Transferir e consultar histórico',Icon:Package,run:()=>window.dispatchEvent(new CustomEvent('vigilia:delivery',{detail:{from:sender.id}}))});
    if(sender)list.push({bookmark:'vault',title:'Baú do grupo',hint:'Guardar e retirar itens e ouro · Histórico',Icon:Archive,run:()=>window.dispatchEvent(new CustomEvent('vigilia:delivery',{detail:{from:sender.id,vault:true}}))});
    list.push({bookmark:'journal',title:'Diário da jornada',hint:'Cenas, decisões e missões',Icon:BookOpen,run:()=>journal()});
    list.push({bookmark:'evidence',title:'Minhas pistas',hint:'Arquivo pessoal · anotações e missões',Icon:Feather,run:()=>setMode('evidence')});
    list.push({bookmark:'gallery',title:'Teatro de golpes',hint:'Animações · pixel art · mapa de treino · bloqueio · rever ataques',Icon:Clapperboard,run:()=>setMode('gallery')});
    if(gm)list.push({bookmark:'recap',title:'Na última sessão',hint:'Recapitular · preparar resumo do diário',Icon:BookOpen,run:()=>setMode('recap')});
    if(gm&&map)list.push({bookmark:'travel',title:'Viagem do grupo',hint:'Atlas · Trazer tokens e escolher a chegada',Icon:Compass,run:()=>window.dispatchEvent(new Event('vigilia:travel'))});
    if(gm&&map)list.push({bookmark:'deployment',title:'Reforços e emboscadas',hint:'Posicionar criaturas · guardar formações neste mapa',Icon:MapPin,run:()=>openDeployment()});
    list.push({bookmark:'sheet',title:'Ficha do herói',hint:'C',Icon:User,run:()=>open('sheet')},
      {bookmark:'chronicle',title:'Crônica da mesa',hint:'Tab',Icon:BookOpen,run:chronicle});
    list.push({bookmark:'reset',title:'Restaurar posições dos painéis',hint:'Reorganizar janelas arrastáveis desta tela',Icon:PanelsTopLeft,run:()=>{
      restoreTablePanels();
      showTacticalAlert('Painéis restaurados nesta janela.');
    }});
    if (!campaign.combat.active) list.push({bookmark:'focus',title:'Contemplar o mapa',hint:'Ocultar painéis · Esc para voltar',Icon:Eye,run:()=>setFocus(true)});
    for (const volume of volumes) if (gm || !volume.gmOnly) list.push({bookmark:volume.id,title:volume.label,hint:volume.desc,Icon:volume.Icon,run:()=>open(volume.id)});
    if (gm && map) for (const mood of moods) list.push({title:mood.title,Icon:mood.Icon,hint:'Clima · '+map.name+(map.weatherEffectsEnabled?' · Regras de clima ativas':''),run:()=>{
      updateCampaign(c=>({...c,maps:c.maps.map(m=>m.id===map.id?{...m,weather:mood.weather,timeOfDay:mood.timeOfDay}:m)}));
      showTacticalAlert(mood.title+' · '+map.name);
    }});
    const term=searchText(query);
    const formula=term.replace(/\s/g,'');
    let roll:Action|undefined;
    if (/^(?:[1-9]|[1-4]\d|50)?d(?:4|6|8|10|12|20|100)(?:[+-]\d{1,3})?$/.test(formula))
      roll={title:'Rolar '+formula,hint:'Abrir dados',Icon:Dices,run:()=>quickRollFormula('Rolagem rápida',formula)};
    for (const q of campaign.questLog||[]) if (q.status==='active') list.push({bookmark:"quest/"+q.id,title:q.title,hint:'Missão em andamento',Icon:Compass,detail:q.description});
    if (term||pins.some(id=>id.includes('/'))) {
      const add=(entry:Action)=>{if(term||pins.includes(entry.bookmark||''))list.push(entry);};
      for (const m of (campaign.sceneMemories||[]).slice().reverse()) {
        add({bookmark:"memory/"+m.id,title:m.title,hint:['Diário',m.place,m.speaker,new Date(m.timestamp).toLocaleDateString('pt-BR')].filter(Boolean).join(' · '),Icon:BookOpen,run:()=>journal(m.id)});
      }
      const book=campaign.compendium;
      if(gm&&map){
        for(const encounter of campaign.savedEncounters||[])if(encounter.entries.length)add({bookmark:"encounter/"+encounter.id,
          title:encounter.name,hint:'Encontro · Posicionar no mapa',Icon:MapPin,run:()=>openDeployment({encounterId:encounter.id})});
        for(const m of book.monsters)add({bookmark:"monster/"+m.id,title:m.name,hint:'Bestiário · ND '+m.cr+' · Posicionar',Icon:MapPin,run:()=>openDeployment({monsterId:m.id})});
      }
      for(const [bookmark,entry] of rules){
        if(!term&&!pins.includes(bookmark))continue;
        const info=[ruleKind(entry)];
        if ('costMp' in entry && entry.costMp) {
          const id=entry.costResourceId||'mp';
          const label=id==='mp'?campaign.settings.resourceShort||'PM':id==='hp'?'PV':book.customResources?.find(res=>res.id===id)?.shortName;
          if(label)info.push(entry.costMp+' '+label);
        }
        if ('damageFormula' in entry && entry.damageFormula) info.push(entry.damageFormula+' '+(entry.damageType||''));
        if ('range' in entry && entry.range) info.push(entry.range);
        add({bookmark,rule:bookmark,title:entry.name,Icon:BookOpen,hint:info.join(' · ')});
      }
    }
    const matches=tableSearch(list,term,pins);
    return roll?[roll,...matches]:matches;
  }
  const rows=mode==='index'&&!page?results():[];
  const selected=Math.min(cursor,Math.max(0,rows.length-1));
  const pinned=(row:Action)=>!!row.bookmark&&pins.includes(row.bookmark);
  const hasPins=!query.trim()&&rows.some(pinned);
  return <>
    <RuleDesk key={bookmarkKey} hidden={!!mode||blocked||focus||!!sceneView} pins={pins}
      toggle={id=>toggleBookmark({bookmark:id})}/>
    <PackDelivery key={'parcel-'+campaign.id}/>
    {gm&&<PartyTravel key={campaign.id}/>}
    {!mode && !blocked && !focus && !sceneView && <QuestCompass open={id=>{setMemory(undefined);setObjective(id);setMode('journey');}}/>}
    {clock && !focus && !sceneView && <aside className="v-clock" data-full={clock.filled===clock.steps}>
      <div><Hourglass size={15}/><strong>{clock.title}</strong><small>{clock.filled}/{clock.steps}</small>
      {gm && <>
        <button aria-label="Recuar relógio" disabled={!clock.filled} onClick={()=>runGmCommand({kind:'tick',id:clock.id,delta:-1})}><Minus size={14}/></button>
        <button aria-label="Avançar relógio" disabled={clock.filled===clock.steps} onClick={()=>runGmCommand({kind:'tick',id:clock.id,delta:1})}><Plus size={14}/></button>
        <button title="Gerenciar relógio" onClick={()=>setMode('clock')}><Feather size={14}/></button></>}
      </div>
      <div role="progressbar" aria-label={clock.title} aria-valuenow={clock.filled} aria-valuemax={clock.steps}>
        {Array.from({length:clock.steps},(_,i)=><i key={i} data-lit={i<clock.filled}/>)}
      </div>
    </aside>}
    {focus && <button className="v-return" onClick={()=>setFocus(false)}><Eye size={16}/>Voltar à mesa · Esc</button>}
    {sceneView && <LiveScene key={sceneView.id} scene={sceneView}/>}
    {mode && <dialog ref={dialog} data-modal-overlay="true" onKeyDown={e=>e.stopPropagation()} className="v-dialog" aria-label="Vigília" onCancel={close}
      onClick={event=>{if(event.target===dialog.current)close();}}>
      {mode==='recap'&&gm?<Journey recap close={close}/>:mode==='gallery'?<StrikeGallery close={close} map={map} recent={strikeReels}/>:mode==='evidence'?<FieldBook close={close}/>:mode==='journey'?<Journey objective={objective} close={close} initial={memory}/> : mode==='clock' && map && gm ? <section className="v-index">
        <header><Hourglass/>Relógio de tensão<button onClick={close} aria-label="Fechar"><X/></button></header>
        <div className="v-form" style={{padding:20}}>
          {clock ? <><strong>{clock.title} · {clock.filled}/{clock.steps}</strong>
            <button onClick={()=>{void runGmCommand({kind:'tick',id:clock.id,delta:'remove'});close();}}>Retirar relógio do mapa</button></> :
          <><label>O que acontece quando o relógio encher?<input maxLength={48} placeholder="A guarda chega ao portão" value={clockTitle} onChange={e=>setClockTitle(e.target.value)}/></label>
          <label>Etapas<select value={steps} onChange={e=>setSteps(Number(e.target.value))}>{[4,6,8,12].map(n=><option key={n}>{n}</option>)}</select></label>
          <span>Todos neste mapa verão o progresso. Use + e − para controlar o ritmo.</span>
          <button disabled={!clockTitle.trim()} className="v-gold" onClick={()=>{void runGmCommand({kind:'clock',mapId:map.id,title:clockTitle,steps});close();}}>Mostrar no mapa</button></>}
        </div>
      </section> : mode==='director' && gm ? <Director close={close}/> :
        <section className="v-index">
          {ruleId ? <RuleReference key={ruleId} id={ruleId} rules={rules} back={back} close={close}
            depth={trail.length} visit={next=>setTrail(stack=>next===page?.rule?[]:stack.includes(next)?stack.slice(0,stack.indexOf(next)+1):[...stack,next])}
            detach={()=>{close();showRule(ruleId);}} pinned={pins.includes(ruleId)} toggle={()=>toggleBookmark({bookmark:ruleId})}/> : page ? <article><header><BookOpen/>{page.title}<button aria-label="Fechar" onClick={close}><X/></button></header>
            <strong>{page.hint}</strong><p>{page.detail}</p><button onClick={()=>setPage(undefined)}>Voltar à busca</button></article> :
          <>
          <header><Search/><input ref={input} value={query} aria-label="Buscar na mesa" placeholder="Buscar ações, regras, itens ou rolar 2d6+3" onChange={e=>{setQuery(e.target.value);setCursor(0);}}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return;
              if(e.ctrlKey&&e.key.toLowerCase()==='d'){
                e.preventDefault();toggleBookmark(rows[selected]);return;
              }
              if (e.key==='Enter'){e.preventDefault();choose(rows[selected]);}
              if (rows.length && ['ArrowDown','ArrowUp'].includes(e.key)) {
                e.preventDefault();setCursor((selected+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length);
              }
            }}/><button aria-label="Fechar" onClick={close}><X/></button></header>
          <div className="v-results">
            {hasPins&&<div className="v-section">Favoritos</div>}
            {rows.map((row,i)=><div key={row.bookmark||row.title+i}>
              {hasPins&&i>0&&pinned(rows[i-1])&&!pinned(row)&&<div className="v-section">Na mesa</div>}
              <div className="v-command">
                <button aria-current={i===selected} onClick={()=>choose(row)}>
                  {row.rule?<RuleMark entry={rules.get(row.rule)!}/>:<row.Icon/>}<span>{row.title}</span><small>{row.hint}</small>
                </button>
                {row.bookmark&&<button className="v-bookmark" aria-pressed={pinned(row)}
                  aria-label={(pinned(row)?'Desafixar ':'Fixar ')+row.title}
                  title={pinned(row)?'Remover dos favoritos':'Fixar nos favoritos'}
                  onClick={()=>toggleBookmark(row)}><Star/><span className="sr-only">Favorito</span></button>}
              </div>
            </div>)}
            {!rows.length && <p>Nenhum resultado. Tente o nome de uma habilidade ou item.</p>}
          </div>
          <footer>↑ ↓ Navegar　 Enter Abrir　 Ctrl+D Favorito　 Esc Fechar</footer></>}
        </section>}
    </dialog>}
  </>;
}
