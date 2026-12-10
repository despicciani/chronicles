import { AbilityIconPicker } from '../AbilityIcon';
import { useState } from 'react';
import { Plus } from 'lucide-react';

interface Props {
  label: string;
  codeRequired?: boolean;
  abilityIcons?: boolean;
  onCreate: (name: string, code: string, iconId?: string) => string | void;
}

export function CreateEntry({ label, codeRequired, abilityIcons, onCreate }: Props) {
  const [iconId, setIconId] = useState<string>();
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  if (!open) return <button type="button" className="rpg-btn-primary editor-create-button"
    onClick={() => { setError(''); setName(''); setIconId(undefined); setOpen(true); }}><Plus size={15}/>{label}</button>;
  return <form className="editor-create" onSubmit={event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get('name') || '').trim();
    if (!name) { setError('Informe um nome.'); return; }
    const message = onCreate(name, String(values.get('code') || '').trim().toLowerCase(), iconId);
    if (message) setError(message);
    else setOpen(false);
  }}>
    <label>Nome<input className="rpg-input" name="name" value={name} onChange={e => setName(e.target.value)} autoFocus required autoComplete="off"/></label>
    {abilityIcons && <AbilityIconPicker ability={{ name, iconId }} onChange={setIconId} />}
    {codeRequired && <label>Código para fórmulas<input className="rpg-input" name="code"
      pattern="[a-zA-Z]+" title="Use apenas letras de A a Z" placeholder="Ex.: san" required/></label>}
    {error && <p role="alert">{error}</p>}
    <div><button type="submit" className="rpg-btn-primary">Criar</button>
      <button type="button" className="rpg-btn-ghost" onClick={() => setOpen(false)}>Cancelar</button></div>
  </form>;
}
