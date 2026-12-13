import {useRef,useState} from 'react';
import {Download,FolderOpen,LockKeyhole} from 'lucide-react';
import {compareBook,decodeBook,encodeBook,fileLimit,restoreBook,type BookOwner,type PersonalBook} from '../utils/fieldBookArchive';
import './book-transfer.css';

type Props={
  owner:BookOwner;book:PersonalBook;name:string;error:string;
  save:(change:(current:PersonalBook)=>PersonalBook)=>boolean;
  done:(id?:string)=>void;
};
export function BookTransfer({owner,book,name,error,save,done}:Props){
  const [preview,setPreview]=useState<ReturnType<typeof decodeBook>>();
  const [warning,warn]=useState('');
  const [append,setAppend]=useState(false);
  const picker=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false);
  async function read(file:File){
    setBusy(true);warn('');setPreview(undefined);setAppend(false);
    try{
      if(file.size>fileLimit)throw Error('A cópia excede 12 MB.');
      setPreview(decodeBook(await file.text(),owner));
    }catch(e){warn(e instanceof Error?e.message:'Não consegui ler a cópia.');}
    finally{setBusy(false);}
  }
  function download(){
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([encodeBook(owner,book)],{type:'application/json'}));
    a.href=url;a.download='Pistas-'+name.replace(/[^\p{L}\d_-]+/gu,'-').slice(0,64)+'-'+new Date().toISOString().slice(0,10)+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  const {fresh,extra}=compareBook(book,preview||{evidence:[]});
  const local=new Map(book.evidence.map(row=>[row.clue.id,row]));
  const track=preview?.tracking&&!book.tracking;
  return <article className="book-transfer">
    <small><LockKeyhole size={14}/> Uso pessoal · {name}</small>
    {!preview&&<><h2>Levar o caderno</h2>
    <p>Baixe uma cópia para abrir com este personagem na mesma campanha. O arquivo contém pistas privadas, marcações e deduções. Guarde-o em um lugar seguro.</p>
    <p>Imagens da mesa dependem dos arquivos do mestre. Links externos não serão carregados ao importar.</p></>}
    <div className="v-line" hidden={!!preview}>
      <button onClick={download} disabled={!book.evidence.length&&!book.tracking}><Download/>Baixar cópia</button>
      <button onClick={()=>picker.current?.click()} disabled={busy}><FolderOpen/>{busy?'Lendo…':'Abrir cópia'}</button>
      <input ref={picker} type="file" hidden accept=".json" onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';if(file)void read(file);
      }}/>
    </div>
    {(warning||error)&&<p role="alert">{warning||error}</p>}
    {preview&&<section>
      <h3>Conferir antes de guardar</h3>
      <p>Novas pistas · {fresh.length} &nbsp; / &nbsp; Já no caderno · {preview.evidence.length-fresh.length}</p>
      {track&&<p>Retomar o acompanhamento da missão salva na cópia.</p>}
      {!!preview.omitted&&<p>Imagens externas ou incompatíveis ignoradas · {preview.omitted}</p>}
      {!!extra.length&&<label><input type="checkbox" checked={append} onChange={e=>setAppend(e.target.checked)}/> Acrescentar deduções e marcações diferentes ({extra.length}) mantendo as atuais</label>}
      <div className="book-inspect">{[...fresh,...extra].map(row=>{
        const old=local.get(row.clue.id);
        return <details key={row.clue.id}>
          <summary>{row.clue.title||'Sem título'} · {old?'Dados diferentes':row.place||'Nova pista'}</summary>
          <p>{row.clue.text}</p>
          {old&&<p><b>Neste computador</b> {old.note||'—'}</p>}
          {row.pins?.map((pin,i)=><p key={i}><b>Marca {i+1}</b> {pin.label}</p>)}
          {row.note&&<p><b>Na cópia</b> {row.note}</p>}
        </details>;
      })}</div>
      <div className="v-line book-confirm"><button className="book-apply" disabled={!fresh.length&&!track&&!(append&&extra.length)}
        onClick={()=>{if(save(current=>restoreBook(current,preview,append)))done((fresh[0]||extra[0])?.clue.id);}}>Importar no caderno</button>
        <button onClick={()=>setPreview(undefined)}>Cancelar</button></div>
    </section>}
  </article>;
}
