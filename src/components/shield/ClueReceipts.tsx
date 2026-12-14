import {Check,Clock3,Eye,MailCheck,WifiOff,X} from 'lucide-react';
import type {ClueReceipt} from '../../shared/types';

const delivery={
  queued:['Na fila',Clock3],away:['Fora da mesa',WifiOff],opened:['Aberta',Eye],
  closed:['Fechada',Check],revoked:['Vínculo alterado',X]
} as const;

export function ClueReceipts({letters}:{letters:ClueReceipt[]}){
  if(!letters?.length)return null;
  return <section className="clue-receipts" aria-label="Entregas desta sessão">
    <h4><MailCheck size={17}/>Entregas desta sessão</h4>
    {letters.map(({id,title,sentAt,recipients},i)=>{
      const shown=recipients.filter(r=>r.status==='opened'||r.status==='closed').length;
      return <details key={id} open={i===0}>
        <summary><time>{sentAt}</time><strong>{title}</strong><small>Exibida em {shown} de {recipients.length}</small></summary>
        <ul aria-live="polite">{recipients.map(({name,status},index)=>{
          const [label,Icon]=delivery[status];
          return <li key={index} data-status={status}><span>{name}</span><small><Icon size={13}/>{label}</small></li>;
        })}</ul>
      </details>;
    })}
    <p>Pistas privadas aguardam a volta do jogador até o fim da sessão. Trocar o dono do herói cancela a entrega pendente.</p>
  </section>;
}
