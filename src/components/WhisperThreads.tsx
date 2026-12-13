import {BookOpen,ChevronDown,MessagesSquare,X} from 'lucide-react';
import type {whisperThreads} from '../shared/chat';

type Props={
  conversations:ReturnType<typeof whisperThreads>;
  selected:string;
  busy:boolean;
  choose:(key:string)=>void;
};

export function WhisperThreads({conversations,selected,busy,choose}:Props){
  if(!conversations.size&&!selected)return null;
  const active=conversations.get(selected);
  return <div className="whisper-threads">
    <label>
      <MessagesSquare/>
      <select aria-label="Filtrar conversa privada" value={selected} disabled={busy}
        title={active?.name||'Escolher uma conversa'} onChange={e=>choose(e.target.value)}>
        <option value="">Todos os sussurros</option>
        {selected&&!active&&<option value={selected} disabled>Fora do histórico</option>}
        {Array.from(conversations.values(),t=><option key={t.key} value={t.key}>{t.name} · {t.count}{t.unread?' ('+t.unread+(t.unread===1?' nova':' novas')+')':''}</option>)}
      </select>
      <span aria-hidden>{active?active.name:selected?'Fora do histórico':'Todos os sussurros'}
        {active&&<b>{active.count}</b>}</span>
      <ChevronDown/>
    </label>
    {selected&&<button type="button" aria-label="Ver todos os sussurros" onClick={()=>choose('')}><X/></button>}
    {selected&&!active?.reply&&<small><BookOpen/>Somente leitura</small>}
  </div>;
}
