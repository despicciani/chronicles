import {useState} from 'react';
import {ArrowDown,ArrowUp,Check,Pencil,Trash2,X} from 'lucide-react';
import type {QuestObjective} from '../shared/types';

export function QuestStep({step,gm,first,last,change}:{
  step:QuestObjective;gm:boolean;first:boolean;last:boolean;
  change:(apply:(steps:QuestObjective[])=>QuestObjective[])=>void;
}){
  const [edit,setEdit]=useState<{before:string;value:string}>();
  const [confirm,ask]=useState(false);
  const conflict=edit&&edit.before!==step.text;
  function save(){
    if(!gm||!edit?.value.trim()||conflict)return;
    const text=edit.value.trim();
    if(text!==step.text)change(rows=>rows.map(o=>o.id===step.id&&o.text===edit.before?{...o,text}:o));
    setEdit(undefined);
  }
  function shift(direction:number){
    change(rows=>{
      const i=rows.findIndex(o=>o.id===step.id);
      const j=i+direction;
      if(i<0||!rows[j])return rows;
      const copy=rows.slice();
      [copy[i],copy[j]]=[copy[j],copy[i]];
      return copy;
    });
  }
  return <div className="quest-step rpg-card" data-objective={step.completed?'done':'open'}>
    {gm&&edit?<div className="quest-revise">
      <input autoFocus aria-label="Texto do objetivo" className="rpg-input" value={edit.value}
        onChange={e=>setEdit({...edit,value:e.target.value})}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return;
          if(e.key==='Escape'||e.key==='Enter'){
            e.stopPropagation();e.preventDefault();
            if(e.key==='Escape')setEdit(undefined);else save();
          }
        }}/>
      <button title="Salvar objetivo" disabled={!!conflict||!edit.value.trim()} onClick={save}><Check/></button>
      <button title="Cancelar edição" onClick={()=>setEdit(undefined)}><X/></button>
      {conflict&&<small role="alert">O texto mudou na mesa. Cancele para ver a versão atual.</small>}
    </div>:<>
      <label>
        <input type="checkbox" disabled={!gm} checked={step.completed} onChange={e=>{
          const completed=e.target.checked;
          change(rows=>rows.map(o=>o.id===step.id?{...o,completed}:o));
        }}/>
        <span>{step.text}</span>
      </label>
      {gm&&<div className="quest-tools">
        {confirm?<><button title="Confirmar exclusão" onClick={()=>change(rows=>rows.filter(o=>o.id!==step.id))}>Excluir</button>
          <button title="Manter objetivo" onClick={()=>ask(false)}><X/></button></>:<>
          <button title="Editar objetivo" onClick={()=>setEdit({before:step.text,value:step.text})}><Pencil/></button>
          <button title="Subir objetivo" disabled={first} onClick={()=>shift(-1)}><ArrowUp/></button>
          <button title="Descer objetivo" disabled={last} onClick={()=>shift(1)}><ArrowDown/></button>
          <button title="Remover objetivo" onClick={()=>ask(true)}><Trash2/></button>
        </>}
      </div>}
    </>}
  </div>;
}
