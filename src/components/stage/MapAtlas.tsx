import { Check, ChevronUp, Compass, Footprints, Eye, Grid2X2, Image, Pencil, Search, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { MapViewMode, TacticalMap } from '../../shared/types';
import { searchText } from '../../utils/searchText';

export function MapAtlas({ maps, current, mode, playerMapId, resolveAssetUrl, select, rename, remove }: {
  maps: TacticalMap[]; current: TacticalMap; mode: MapViewMode; playerMapId: string;
  resolveAssetUrl: (url: string) => string; select: (id: string) => void;
  rename: (id: string, name: string) => void; remove: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<{ id: string; kind: 'rename' | 'remove' } | null>(null);
  const [name, setName] = useState('');
  const target = maps.find(map => map.id === action?.id);
  const visible = maps.filter(map => searchText(map.name).includes(searchText(query)));
  const guidance = mode === 'follow-gm' ? 'A mesa acompanha o mapa que você abrir.'
    : mode === 'gm-peek' ? 'Você está espiando. Os jogadores continuam no mapa da mesa.'
    : 'Cada jogador acompanha o mapa do próprio token.';
  const choose = (id: string) => {
    if (id !== current.id) select(id);
    dialog.current?.close();
  };
  return <>
    <button className="atlas-trigger" type="button" aria-haspopup="dialog" aria-expanded={open}
      title="Alternar mapa do Mestre" onClick={() => {
        setQuery(''); setAction(null); setOpen(true); dialog.current?.showModal();
      }}><span>{current.name}</span><ChevronUp size={13}/></button>
    <dialog ref={dialog} className="map-atlas" aria-label="Atlas da campanha" data-modal-overlay={open || undefined}
      onClose={e => { if (!e.currentTarget.open) setOpen(false); }} onKeyDown={e => e.stopPropagation()}
      onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}>
      {open && <div className="atlas-pages">
        <header><Compass size={25}/><div><h2>Atlas da campanha</h2><p>{guidance}</p></div>
          <button type="button" aria-label="Fechar atlas" onClick={() => dialog.current?.close()}><X size={17}/></button></header>
        {target && action ? <form className="atlas-edit" onSubmit={event => {
          event.preventDefault();
          if (action.kind === 'rename') { if (!name.trim()) return; rename(target.id, name.trim()); }
          else { if (maps.length < 2) return; remove(target.id); }
          setAction(null); setQuery('');
        }}>
          {action.kind === 'rename' ? <label>Renomear mapa
            <input autoFocus onFocus={e=>e.target.select()} value={name} maxLength={100} required
              onChange={e=>setName(e.target.value)}/>
          </label> : <><h3>Excluir “{target.name}”?</h3>
            <p>O mapa, seus tokens, marcas e desenhos serão removidos da campanha. As fichas dos heróis continuam salvas.</p></>}
          <div><button type="button" autoFocus={action.kind === 'remove'} onClick={() => setAction(null)}>Cancelar</button>
            <button type="submit" data-danger={action.kind === 'remove'} disabled={action.kind === 'rename' ? !name.trim() : maps.length < 2}>
              {action.kind === 'rename' ? 'Salvar nome' : 'Excluir mapa'}</button></div>
        </form> : <><label className="atlas-search"><Search size={15}/><input autoFocus type="search" aria-label="Buscar mapa" placeholder="Buscar mapa" value={query} onChange={e => setQuery(e.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && visible.length === 1) {
              event.preventDefault();
              choose(visible[0].id);
            }
          }}/></label>
        <div className="atlas-index">
          {!visible.length && <p role="status">Nenhum mapa corresponde à busca.</p>}
          {visible.map(map => {
            const active = current.id === map.id;
            const heroes = map.tokens.filter(t => t.type === 'character');
            return <article key={map.id}><button type="button" aria-current={active ? 'page' : undefined}
              onClick={() => choose(map.id)}>
              <span className="atlas-chart" aria-hidden="true" data-mode={map.mode}>
                {map.backgroundUrl && <img src={resolveAssetUrl(map.backgroundUrl)} alt="" loading="lazy"
                  onError={event => { event.currentTarget.hidden = true; }}/>}
                {heroes.map(hero => <i key={hero.id} style={{
                  left: Math.min(98, Math.max(2, (hero.x + .5) / Math.max(1,map.gridWidth) * 100)) + '%',
                  top: Math.min(96, Math.max(4, (hero.y + .5) / Math.max(1,map.gridHeight) * 100)) + '%',
                  backgroundColor:hero.color,
                }}/>)}
              </span>
              <strong>{map.name}</strong>
              <small>{map.mode === 'scene' ? <Image size={12}/> : <Grid2X2 size={12}/>}
                {map.mode === 'scene' ? 'Cena' : map.gridWidth + ' × ' + map.gridHeight} · {heroes.length} {heroes.length === 1 ? 'herói' : 'heróis'}</small>
              {active && <span className="atlas-mark"><Check size={12}/> Aberto</span>}
              {mode === 'gm-peek' && playerMapId === map.id && <span className="atlas-table"><Eye size={12}/> Mesa</span>}
            </button>
              <div className="atlas-tools">
                {map.mode==='tactical'&&<button type="button" data-travel={map.id} aria-label={'Viajar para '+map.name}
                  onClick={()=>{dialog.current?.close();window.dispatchEvent(new CustomEvent('vigilia:travel',{detail:map.id}));}}>
                  <Footprints size={13}/> Viajar</button>}
                <button type="button" aria-label={'Renomear ' + map.name} onClick={() => { setName(map.name); setAction({ id: map.id, kind: 'rename' }); }}><Pencil size={12}/> Renomear</button>
                <button type="button" disabled={maps.length < 2} title={maps.length < 2 ? 'A campanha precisa de pelo menos um mapa' : 'Excluir mapa'}
                  aria-label={'Excluir ' + map.name} onClick={() => setAction({ id: map.id, kind: 'remove' })}><Trash2 size={12}/> Excluir</button>
              </div>
            </article>;
          })}
        </div></>}
      </div>}
    </dialog>
  </>;
}
