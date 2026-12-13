import {useState} from 'react';
import {BookOpen,RotateCw,Save,Trash2} from 'lucide-react';
import {readFormations,shiftFormation,type Formation,type Template} from './travelFormations';
import type {TravelCommand} from '../../shared/types';

const zero={x:0,y:0};
type Props={
  campaignId:string;ids:string[];command?:TravelCommand;anchor:TravelCommand['anchor'];
  apply:(spots:Formation)=>void;rotate:()=>void;reset:()=>void;
  linked:boolean;link:(value:boolean)=>void;count:number;
};

export function FormationBook({campaignId,ids,command,anchor,apply,rotate,reset,linked,link,count}:Props){
  const key='vigilia:formations:'+campaignId;
  const [list,setList]=useState(()=>{
    try{return readFormations(localStorage.getItem(key))}catch{return []}
  });
  const [name,setName]=useState('');
  const [message,tell]=useState('');
  const [removing,remove]=useState('');
  function persist(next:Template[],note:string){
    try{
      localStorage.setItem(key,JSON.stringify(next));
      setList(next);setName('');remove('');tell(note);
    }catch{tell('Não foi possível gravar neste computador.')}
  }
  const title=name.trim();
  return <details className="v-formations">
    <summary><BookOpen size={15}/>Formações{list.length?' · '+list.length:''}</summary>
    {list.map(item=>{
      const matches=item.spots.filter(p=>ids.includes(p.heroId));
      const deleting=removing===item.name;
      return <div key={item.name}>
        <button type="button" disabled={!matches.length} title="Aplicar aos viajantes presentes"
          onClick={()=>{
            apply(shiftFormation(matches,zero,anchor));remove('');
            tell(matches.length===ids.length?'Posições carregadas. Confira o mapa.':matches.length+' de '+ids.length+' posicionados. Os demais ficam no automático.');
          }}>{item.name}<small>{matches.length}/{item.spots.length}</small></button>
        <button type="button" aria-label={'Excluir formação '+item.name}
          onClick={()=>remove(deleting?'':item.name)}>{deleting?'Cancelar':<Trash2 size={14}/>}</button>
        {deleting&&<button type="button" onClick={()=>persist(list.filter(v=>v!==item),'Formação excluída.')}>Excluir</button>}
      </div>
    })}
    <form onSubmit={e=>{
      e.preventDefault();
      if(!title||!command)return;
      const spots=shiftFormation(command.passengers,anchor,zero);
      persist([...list.filter(v=>v.name!==title),{name:title,spots}],'Formação salva neste computador.');
    }}>
      <input maxLength={40} aria-label="Nome da formação" placeholder="Guarda da frente" value={name}
        onChange={e=>{setName(e.target.value);tell('')}}/>
      <button disabled={!command||!title}><Save size={13}/>{list.some(v=>v.name===title)?'Substituir':'Salvar'}</button>
    </form>
    {count>0&&<>
      <label><input type="checkbox" checked={linked} onChange={e=>link(e.target.checked)}/>Mover com a entrada</label>
      <div><button type="button" onClick={rotate}><RotateCw size={14}/>Girar 90°</button>
        <button type="button" onClick={()=>{reset();tell('')}}>Reagrupar</button></div>
    </>}
    <p role="status">{message||'Salve as posições de todos os viajantes para outros mapas desta campanha.'}</p>
  </details>;
}
