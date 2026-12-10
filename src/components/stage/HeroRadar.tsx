import { Eye, MapPin, Search } from 'lucide-react';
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
export function HeroRadar({ heroes, maps, current, players, follow, focus, move }: {
  heroes: Character[]; maps: TacticalMap[]; current: TacticalMap; players: ConnectedPlayerInfo[]; follow: boolean;
  focus: (heroId:string,mapId:string,tokenId:string)=>void; move:(heroId:string,mapId:string)=>void;
}) {
  const [query, setQuery] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  const entries = heroes.map(hero=>({hero, location:locateRadarHero(hero,maps,current.id)}))
    .filter(({hero, location}) => !search || normalize([hero.name, location?.map.name].join(' ')).includes(search));
  const groups = [current,...maps.filter(m=>m.id!==current.id),undefined];
  return <div className="radar-atlas">
    <label className="radar-search"><Search size={14} aria-hidden="true"/>
      <input type="search" aria-label="Buscar herói ou mapa no radar" placeholder="Buscar herói ou mapa" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>
    {search && !entries.length && <p role="status">Nenhum herói corresponde à busca.</p>}
    {groups.map(map => {
    const rows = entries.filter(e=>e.location?.map.id===map?.id);
    if (!rows.length && (search || map?.id !== current.id)) return null;
    return <section data-current={map?.id === current.id} key={map?.id ?? 'unplaced'}>
      <h4><MapPin size={13}/>{map?.name || 'Sem token no mapa'} {map?.id===current.id && <small>atual</small>}<b>{rows.length}</b></h4>
      {!rows.length && <p>Nenhum herói neste mapa.</p>}
      {rows.map(({hero,location})=>{
        const online = players.some(p=>p.role!=='gm' && (p.characterId===hero.id || (hero.ownerPlayerId && p.playerId===hero.ownerPlayerId)));
        const label = location && location.map.id!==current.id && follow ? 'Abrir '+location.map.name+' para a mesa e localizar '+hero.name : 'Localizar '+hero.name;
        return <div key={hero.id} className="radar-entry" data-online={online}>
          <button type="button" className="radar-locate" disabled={!location} aria-label={label} title={label}
            onClick={()=>location && focus(hero.id,location.map.id,location.token.id)}>
            <TokenPortrait name={hero.name} imageUrl={hero.portraitUrl || location?.token.imageUrl} sizePx={32} frameStyle={hero.tokenFrameStyle} playerColor={hero.playerColor}/>
            <span><strong>{hero.name}</strong><small>{online ? 'Online' : 'Offline'}{location && location.map.id!==current.id && follow && ' · Abrir mapa da mesa'}</small></span>
            {location && <Eye size={14}/>}
          </button>
          <div className="radar-destinations">
            {map?.id!==current.id && <button type="button" onClick={()=>move(hero.id,current.id)}>{location ? 'Trazer para ' : 'Colocar em '}{current.name}</button>}
            {maps.length>1 && <select className="rpg-input" aria-label={'Enviar '+hero.name+' para outro mapa'} value="" onChange={e=>e.target.value && move(hero.id,e.target.value)}>
              <option value="">Enviar para…</option>{maps.filter(m=>m.id!==map?.id).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
            </select>}
          </div>
        </div>;
      })}
    </section>;
  })}</div>;
}
