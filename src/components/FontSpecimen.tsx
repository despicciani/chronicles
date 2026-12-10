import { Check, ChevronDown, Dices, Type } from 'lucide-react';
import { useState } from 'react';

const UI_FONT_OPTIONS = [
    { id: 'philosopher', label: 'Philosopher', note: 'Semi-serifa fantasia', css: "'Philosopher', Georgia, serif" },
    { id: 'marcellus', label: 'Marcellus', note: 'Clássica RPG', css: "'Marcellus', Georgia, serif" },
    { id: 'spectral', label: 'Spectral', note: 'Serifa sombria', css: "'Spectral', Georgia, serif" },
    { id: 'eb-garamond', label: 'EB Garamond', note: 'Grimório clássico', css: "'EB Garamond', Georgia, serif" },
    { id: 'lora', label: 'Lora', note: 'Serifa suave', css: "'Lora', Georgia, serif" },
    { id: 'alegreya', label: 'Alegreya', note: 'Traço caligráfico', css: "'Alegreya', Georgia, serif" },
    { id: 'crimson', label: 'Crimson Pro', note: 'Serifa de livro', css: "'Crimson Pro', Georgia, serif" },
    { id: 'atkinson', label: 'Atkinson', note: 'Alta legibilidade', css: "'Atkinson Hyperlegible Next', sans-serif" },
    { id: 'jakarta', label: 'Jakarta Sans', note: 'Moderna nítida', css: "'Plus Jakarta Sans', system-ui, sans-serif" },
  ] as const;

export function FontSpecimen({selected, apply}: {selected:string; apply:(id:string)=>void}) {
  const [preview, setPreview] = useState<string | null>(null);
  const active = UI_FONT_OPTIONS.find(font => font.id === selected) || UI_FONT_OPTIONS[0];
  const sample = UI_FONT_OPTIONS.find(font => font.id === preview) || active;
  return <details className="font-specimen" onToggle={e => { if (!e.currentTarget.open) setPreview(null); }}>
    <summary><Type size={15}/><span>Fonte da interface</span><strong>{active.label}</strong><ChevronDown size={13}/></summary>
    <div className="font-sample" style={{fontFamily:sample.css}} aria-label={'Prévia de '+sample.label}>
      <small>{sample.label}</small><strong>Teste de Percepção</strong>
      <p><Dices size={14}/> 1d20 + 4 <span>CD 15</span></p>
    </div>
    <div className="font-choices" onMouseLeave={()=>setPreview(null)} onBlur={e=>{
      if (!e.currentTarget.contains(e.relatedTarget)) setPreview(null);
    }}>
      {UI_FONT_OPTIONS.map(font => <button type="button" key={font.id} aria-pressed={font.id===selected}
        onMouseEnter={()=>setPreview(font.id)} onFocus={()=>setPreview(font.id)} onClick={()=>apply(font.id)}>
        <strong style={{fontFamily:font.css}}>{font.label}</strong><small>{font.note}</small>
        {font.id===selected && <Check size={12} aria-hidden="true"/>}
      </button>)}
    </div>
  </details>;
}
