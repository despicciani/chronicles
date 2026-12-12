import { Dices, Feather, Heart, MapPin, Minus, Plus, Shield, Skull, Trash2 } from 'lucide-react';
import type { MonsterDef, SavedEncounter } from '../../shared/types';
import { TokenPortrait } from '../TokenPortrait';

export function EncounterBrief({ encounter, monsters, destination, edit, deploy, discard, preview,active,busy }: {
  encounter: SavedEncounter; monsters: MonsterDef[]; destination?: string;
  preview:()=>void;active:boolean;busy:boolean;
  edit: (patch: Partial<SavedEncounter>) => void; deploy: (initiative: boolean) => void; discard: () => void;
}) {
  const { entries } = encounter;
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  function changeCount(monsterId: string, delta: number) {
    const exists = entries.some(entry => entry.monsterId === monsterId);
    edit({ entries: exists ? entries.map(entry => entry.monsterId === monsterId ? { ...entry, count: entry.count + delta } : entry)
      .filter(entry => entry.count > 0) : [...entries, { monsterId, count: 1 }] });
  }
  return <article className="encounter-brief">
    <header><div><h3>{encounter.name}</h3><p><MapPin size={15}/> {destination || 'Nenhum mapa ativo'}</p></div>
      <button type="button" title="Excluir encontro" aria-label="Excluir encontro" onClick={discard}><Trash2 size={15}/></button>
    </header>
    <details className="encounter-notes"><summary><Feather size={15}/> Editar nome e notas</summary>
      <label>Nome do encontro<input className="rpg-input" value={encounter.name} onChange={e => edit({name:e.target.value})}/></label>
      <label>Notas / gatilho<textarea className="rpg-input" rows={2} value={encounter.description || ''} onChange={e => edit({description:e.target.value})}/></label>
    </details>
    {encounter.description && <p className="encounter-trigger">{encounter.description}</p>}
    <section><div className="encounter-roster-heading"><h4><Skull size={16}/> Criaturas <b>{total}</b></h4>
      <select aria-label="Adicionar criatura ao encontro" className="rpg-input" value="" onChange={e => e.target.value && changeCount(e.target.value,1)}>
        <option value="">Adicionar criatura…</option>
        {monsters.map(m => <option key={m.id} value={m.id}>{m.name} · ND {m.cr}{m.isBoss ? ' · Chefe' : ''}</option>)}
      </select></div>
      {entries.length === 0 && <p>Escolha uma criatura do bestiário para montar o encontro.</p>}
      <ul>{entries.map(entry => {
        const mon = monsters.find(m => m.id === entry.monsterId);
        const name = mon?.name || 'Criatura ausente do bestiário';
        return <li key={entry.monsterId}><TokenPortrait name={name} imageUrl={mon?.imageUrl} playerColor={mon?.tokenColor || '#aa8561'}
          frameStyle={mon?.isBoss ? 'crimson' : 'gold'} iconHint={mon?.type} sizePx={38}/>
          <div><strong>{name}</strong><small>{mon?.isBoss && 'Chefe · '}ND {mon?.cr ?? '?'} <Heart size={12}/> {mon?.maxHp ?? '?'} PV <Shield size={12}/> CA {mon?.defense ?? '?'}</small></div>
          <div className="encounter-quantity"><button type="button" aria-label={'Retirar uma unidade de ' + name} onClick={()=>changeCount(entry.monsterId,-1)}><Minus size={13}/></button>
            <b key={entry.count}>{entry.count}×</b><button type="button" aria-label={'Adicionar uma unidade de ' + name} onClick={()=>changeCount(entry.monsterId,1)}><Plus size={13}/></button></div>
        </li>;
      })}</ul>
    </section>
    <footer><button type="button" className="rpg-btn-primary" disabled={!total||!destination||busy} onClick={preview}><MapPin size={15}/>Posicionar no mapa</button>
      <button type="button" disabled={!total || !destination || busy} onClick={()=>deploy(false)}>{active?'Reforçar no centro':'Invocar no centro'}</button>
      {!active&&<button type="button" className="rpg-btn-crimson" disabled={!total || !destination || busy} onClick={()=>deploy(true)}><Dices size={15}/> Invocar e rolar iniciativa</button>}</footer>
  </article>;
}
