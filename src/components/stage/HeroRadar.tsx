import { RadarChart, type RadarCamera } from './RadarChart';

import { Scan,HeartPulse,Users,Eye, MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import type { Character, TacticalMap, ConnectedPlayerInfo } from '../../shared/types';
import { TokenPortrait } from '../TokenPortrait';

export function locateRadarHero(hero: Character, maps: TacticalMap[], activeMapId: string) {
  const candidates = [maps.find(m => m.id === hero.tokenMapId), maps.find(m => m.id === activeMapId), ...maps];
  for (const map of candidates) {
    const token = map?.tokens.find(t => t.type === 'character' && t.referenceId === hero.id);
    if (map && token) return {map, token};
  }
}
export function HeroRadar({ camera, heroes, maps, current, players, maxHp, frame, follow, focus, move }: {
  camera?: RadarCamera; heroes: Character[]; maps: TacticalMap[]; current: TacticalMap; players: ConnectedPlayerInfo[]; follow: boolean;
  frame?:(tokens:TacticalMap['tokens'])=>void; maxHp?:(hero:Character)=>number;
  focus: (heroId:string,mapId:string,tokenId:string)=>void; move:(heroId:string,mapId:string)=>void;
}) {
  const [active,highlight]=useState<string>();
  const [query, setQuery] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  const [onlyOnline,setOnlyOnline]=useState(false);
  const [low,setLow]=useState(false);
  const filtering=!!search||onlyOnline||low;
  const entries = heroes.map(hero=>{
    const location=locateRadarHero(hero,maps,current.id);
    const online=players.some(p=>p.role!=='gm' && (p.characterId===hero.id || (!p.characterId && hero.ownerPlayerId && p.playerId===hero.ownerPlayerId)));
    const maximum=maxHp?.(hero)??location?.token.maxHp;
    const wounded=!!maximum&&hero.hp<=maximum/2;
    return {hero,location,online,maximum,wounded};
  }).filter(({hero,location,online,wounded})=>(!onlyOnline||online)&&(!low||wounded)&&
    (!search||normalize([hero.name,location?.map.name].join(' ')).includes(search)));
  const groups = [current,...maps.filter(m=>m.id!==current.id),undefined];
  return <div className="radar-atlas">
    <div className="radar-options"><label className="radar-search"><Search size={14} aria-hidden="true"/>
      <input type="search" aria-label="Buscar herói ou mapa no radar" placeholder="Buscar herói ou mapa" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>
    <div className="radar-filter">
      <button type="button" aria-pressed={onlyOnline} onClick={()=>setOnlyOnline(!onlyOnline)}><Users/>Online</button>
      <button type="button" aria-pressed={low} onClick={()=>setLow(!low)}><HeartPulse/>Até 50% de PV</button>
    </div>
    </div>
    {filtering && !entries.length && <p role="status">Nenhum herói com esses filtros.</p>}
    {groups.map(map => {
    const rows = entries.filter(e=>e.location?.map.id===map?.id);
    if (!rows.length && (filtering || map?.id !== current.id)) return null;
    return <section data-current={map?.id === current.id} key={map?.id ?? 'unplaced'}>
      <h4><MapPin size={13}/>{map?.name || 'Sem token no mapa'} {map?.id===current.id && <small>atual</small>}<b>{rows.length}</b></h4>
      {camera&&map===current&&map.mode==='tactical'&&rows.length>0&&<RadarChart camera={camera} map={map} active={active}
        dots={rows.map(({hero,location,wounded})=>({id:hero.id,name:hero.name,token:location!.token,wounded}))}/>}
      {!rows.length && <p>Nenhum herói neste mapa.</p>}
      {map?.id===current.id&&frame&&rows.length>0&&<button type="button" className="radar-frame"
        title="Ajustar só a sua câmera aos heróis listados neste mapa"
        onClick={()=>frame(rows.map(row=>row.location!.token))}><Scan size={16}/>Enquadrar {rows.length===1?'herói':'grupo'}<small>Só minha câmera</small></button>}
      {rows.map(({hero,location,online,maximum,wounded})=>{
        const label = location && location.map.id!==current.id && follow ? 'Abrir '+location.map.name+' para a mesa e localizar '+hero.name : 'Localizar '+hero.name;
        return <div key={hero.id} className="radar-entry" data-online={online}
          onPointerEnter={()=>highlight(hero.id)} onPointerLeave={()=>highlight(undefined)}
          onFocus={()=>highlight(hero.id)} onBlur={()=>highlight(undefined)}>
          <button type="button" className="radar-locate" disabled={!location} aria-label={label} title={label}
            onClick={()=>location && focus(hero.id,location.map.id,location.token.id)}>
            <TokenPortrait name={hero.name} imageUrl={hero.portraitUrl || location?.token.imageUrl} sizePx={32} frameStyle={hero.tokenFrameStyle} playerColor={hero.playerColor}/>
            <span><strong>{hero.name}</strong><small>{online ? 'Online' : 'Offline'}{location && location.map.id!==current.id && follow && ' · Abrir mapa da mesa'}</small></span>
            {!!maximum&&<b className="radar-vital" data-low={wounded} title="Pontos de vida">
              {hero.hp}/{maximum} PV
              <i><i style={{width:Math.min(100,Math.max(0,hero.hp/maximum*100))+'%'}}/></i>
            </b>}
            {location && <Eye size={14}/>}
          </button>
          <div className="radar-destinations">
            {current.mode==='tactical' && map?.id!==current.id && <button type="button" onClick={()=>move(hero.id,current.id)}>{location ? 'Trazer para ' : 'Colocar em '}{current.name}</button>}
            {maps.some(m=>m.mode==='tactical'&&m.id!==map?.id&&m.id!==current.id) && <select className="rpg-input" aria-label={'Enviar '+hero.name+' para outro mapa'} value="" onChange={e=>e.target.value && move(hero.id,e.target.value)}>
              <option value="">Enviar para…</option>{maps.filter(m=>m.mode==='tactical'&&m.id!==map?.id&&m.id!==current.id).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
            </select>}
          </div>
        </div>;
      })}
    </section>;
  })}</div>;
}
