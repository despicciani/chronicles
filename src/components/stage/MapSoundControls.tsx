import { Headphones, Volume2, Move, Trash2 } from 'lucide-react';
import type { MapSoundSource, TacticalMap } from '../../shared/types';
import { mapSoundNames } from '../../shared/mapSound';
import { FileUploadButton } from '../FileUploadButton';

interface Props {
  map: TacticalMap;
  selectedId: string;
  select: (id: string) => void;
  listenerId: string;
  listen: (id: string) => void;
  patch: (id: string, change: Partial<MapSoundSource>) => void;
  move: () => void;
  remove: (id: string) => void;
}

export function MapSoundControls({ map, selectedId, select, listenerId, listen, patch, move, remove }: Props) {
  const sources = map.soundSources || [];
  if (!sources.length) return null;
  const source = sources.find(s => s.id === selectedId) || sources[0];
  const heroes = map.tokens.filter(t => t.type === 'character');
  return <section className="space-y-2 border-t border-amber-200/20 pt-2 text-xs">
    <label className="flex items-center gap-2"><Headphones size={15}/> Escutar como
      <select className="rpg-input min-w-0 flex-1" value={heroes.some(t => t.id === listenerId) ? listenerId : ''} onChange={e => listen(e.target.value)}>
        <option value="">Escuta desligada</option>{heroes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
    <label className="flex items-center gap-2"><Volume2 size={15}/> Fonte
      <select className="rpg-input min-w-0 flex-1" value={source.id} onChange={e => select(e.target.value)}>
        {sources.map(s => <option key={s.id} value={s.id}>{s.preset === 'custom' ? s.filename : mapSoundNames[s.preset]} · {s.x + 1}, {s.y + 1}</option>)}
      </select></label>
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Som da fonte" className="rpg-input min-w-0 flex-1" value={source.preset}
        onChange={e => patch(source.id, { preset: e.target.value as MapSoundSource['preset'] })}>
        {Object.entries(mapSoundNames).filter(([k]) => k !== 'custom' || source.audioUrl).map(([k,v]) =>
          <option key={k} value={k}>{k === 'custom' ? source.filename || v : v}</option>)}
      </select>
      <FileUploadButton accept="audio/*" label="Carregar áudio" onUploaded={(url, filename) => patch(source.id, { preset: 'custom', audioUrl: url, filename })}/>
    </div>
    <label className="flex gap-2 items-center">Alcance
      <input type="range" className="min-w-0 flex-1" min={1} max={90} value={source.radiusMeters}
        onChange={e => patch(source.id, { radiusMeters: Number(e.target.value) })}/>{source.radiusMeters} m</label>
    <label className="flex gap-2 items-center">Volume
      <input type="range" className="min-w-0 flex-1" min={0} max={100} value={Math.round(source.volume * 100)}
        onChange={e => patch(source.id, { volume: Number(e.target.value) / 100 })}/>{Math.round(source.volume * 100)}%</label>
    <div className="flex items-center gap-2">
      <label><input type="checkbox" checked={source.enabled} onChange={e => patch(source.id, { enabled: e.target.checked })}/> Ativa</label>
      <button type="button" className="rpg-btn-ghost flex items-center gap-1" onClick={move}><Move size={13}/> Reposicionar</button>
      <button type="button" aria-label="Excluir fonte" title="Excluir fonte" className="rpg-btn-ghost" onClick={() => remove(source.id)}><Trash2 size={14}/></button>
    </div>
  </section>;
}
