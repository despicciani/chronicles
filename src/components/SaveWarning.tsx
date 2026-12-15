import {useState} from 'react';
import {BookDashed,RefreshCw} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import './saveWarning.css';

export function SaveWarning(){
  const {retrySave,vaultSaveFailed}=useCampaignFields('retrySave','vaultSaveFailed');
  return retrySave?<Pending retrySave={retrySave} vault={vaultSaveFailed}/>:null;
}

function Pending({retrySave,vault}:{vault?:boolean;retrySave:()=>Promise<boolean>}){
  const [status,setStatus]=useState<'idle'|'busy'|'failed'>('idle');
  async function retry(){
    if(status==='busy')return;
    setStatus('busy');
    setStatus(await retrySave()?'idle':'failed');
  }
  return <aside className="save-warning" role="alert">
    <BookDashed size={23} aria-hidden/>
    <div><strong>{status==='busy'?'Salvando a mesa…':status==='failed'?'A gravação ainda está pendente':vault?'Cofre de Heróis pendente':'Falha ao salvar a mesa'}</strong>
      <p>{vault?'Campanha salva. Mantenha a mesa aberta para atualizar as fichas.':'Mantenha a mesa aberta. Confira o espaço em disco e a permissão de escrita.'}</p></div>
    <button onClick={retry} disabled={status==='busy'}><RefreshCw size={14}/>Tentar salvar</button>
  </aside>;
}
