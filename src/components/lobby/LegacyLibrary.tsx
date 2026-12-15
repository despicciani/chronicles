import {useEffect,useState} from 'react';
import {BookOpen,Check,Copy,Image,Map,RefreshCw,Users} from 'lucide-react';
import {OrnateFrame} from '../OrnateFrame';
import './legacy-library.css';

type Entry={key:string;name:string;gm:string;modified:number;maps:number;heroes:number;files:number;missing:number;copied?:string};
type Index={list:Entry[];invalid:number};
declare global {
  interface Window {
    legacyLibrary?:{
      notes?:()=>Promise<{key:string;data:string}[]|{error:string}>;
      list:()=>Promise<Index|{error:string}>;
      copy:(key:string)=>Promise<{id:string}|{error:string}>;
    }
  }
}
const date=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});
const count=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);

export function LegacyLibrary({refresh,open}:{refresh:()=>Promise<unknown>;open:(id:string)=>Promise<unknown>}){
  const [index,setIndex]=useState<Index>();
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [selected,select]=useState('');
  async function read(){
    setBusy('read');setError('');select('');
    try{
      const result=await window.legacyLibrary!.list();
      if('error' in result)setError(result.error);
      else setIndex(result);
    }catch{setError('Não foi possível consultar a biblioteca da Vigília.')}
    finally{setBusy('')}
  }
  useEffect(()=>{void read()},[]);
  async function bring(entry:Entry){
    setBusy(entry.key);setError('');
    try{
      if(entry.copied){await open(entry.copied);return}
      const result=await window.legacyLibrary!.copy(entry.key);
      if('error' in result){setError(result.error);return}
      setIndex(prev=>prev&&({...prev,list:prev.list.map(item=>item.key===entry.key?{...item,copied:result.id}:item)}));
      select('');
      await refresh();
    }catch{setError('Confira a biblioteca da Vigília e atualize a lista antes de tentar de novo.')}
    finally{setBusy('')}
  }
  return <OrnateFrame className="legacy-shelf rpg-glass-panel">
    <header>
      <div><small>Arquivo local</small><h2>Mesas da Vigília</h2></div>
      <button type="button" onClick={read} disabled={!!busy}><RefreshCw/>Atualizar</button>
    </header>
    <p>Escolha uma campanha da Vigília neste computador. Você poderá continuar a cópia no Chronicles sem alterar a original.</p>
    {error&&<p role="alert">{error}</p>}
    {busy==='read'&&<p role="status">Procurando campanhas…</p>}
    {index?.invalid? <p role="status">{count(index.invalid,'arquivo ilegível','arquivos ilegíveis')} na pasta de origem.</p>:null}
    {index?.list.length===0&&<p>Nenhuma campanha encontrada. Abra esta página no computador que hospedava a mesa.</p>}
    {index?.list.map(entry=><article key={entry.key}>
      <small>{entry.gm} · {date.format(entry.modified)}</small>
      <h3>{entry.name}</h3>
      <div className="legacy-details">
        <span><Map/>{count(entry.maps,'mapa','mapas')}</span>
        <span><Users/>{count(entry.heroes,'herói','heróis')}</span>
        <span><Image/>{count(entry.files,'arquivo de mídia','arquivos de mídia')}</span>
      </div>
      {entry.missing>0&&<p className="legacy-warning">{count(entry.missing,'arquivo ausente','arquivos ausentes')}. A cópia ficará sem essa mídia.</p>}
      {entry.copied?<footer><span role="status"><Check/>Cópia no Chronicles</span>
        <button className="rpg-btn-primary" type="button" disabled={!!busy} onClick={()=>bring(entry)}><BookOpen/>Abrir cópia</button></footer>
        :selected===entry.key?<section>
          <p>“{entry.name} · Cópia” terá fichas próprias no cofre. Ao entrar, os jogadores precisam escolher os heróis de novo. A mesa original fica intacta.</p>
          <footer><button type="button" disabled={!!busy} onClick={()=>select('')}>Cancelar</button>
            <button type="button" className="rpg-btn-primary" disabled={!!busy} onClick={()=>bring(entry)}>
              <Copy/>{busy===entry.key?'Copiando…':entry.missing?'Copiar mesmo assim':'Confirmar cópia'}
            </button></footer>
        </section>:<footer><button type="button" disabled={!!busy} onClick={()=>select(entry.key)}><Copy/>Criar cópia</button></footer>}
    </article>)}
  </OrnateFrame>;
}
