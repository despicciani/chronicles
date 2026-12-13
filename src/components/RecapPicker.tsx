import {Bookmark,Check,ChevronLeft,Clock,GitBranch,MapPin,Search,Signpost,VenetianMask} from 'lucide-react';
import type {RecapSuggestion,RecapSource} from '../utils/recapCuts';
import './recap-picker.css';

const icons={chain:GitBranch,speaker:VenetianMask,place:MapPin,marks:Bookmark,choices:Signpost,search:Search,recent:Clock};
type Props={
  options:RecapSuggestion[];selected?:RecapSuggestion;choose:(source?:RecapSource)=>void;
  page?:string;select:(id:string)=>void;apply:()=>void;cancel:()=>void;
};

export function RecapPicker({options,selected,choose,select,page,apply,cancel}:Props){
  return <div className="recap-picker">
    <button onClick={()=>selected?choose(undefined):cancel()}><ChevronLeft/>{selected?'Outras seleções':'Arquivo de cenas'}</button>
    {selected?<><strong>{selected.label}</strong>
      <small>{selected.scenes.length} de {selected.total} em ordem de apresentação. As cenas em comum mantêm suas legendas.</small>
      <ol>{selected.scenes.map(m=><li key={m.id}><button aria-current={page===m.id} onClick={()=>select(m.id)}>{m.title}
        <small>{[new Date(m.timestamp).toLocaleDateString('pt-BR'),m.place,m.speaker].filter(Boolean).join(' · ')}</small>
      </button></li>)}</ol>
      <button className="v-gold" onClick={apply}><Check/>Usar no rascunho</button>
    </>:<>
      <strong>Montar resumo</strong>
      <small>Confira a lista antes de substituir o rascunho. Só você vê esta seleção.</small>
      <div>{options.map(({kind,label,scenes})=>{
        const Icon=icons[kind];
        return <button key={kind} data-source={kind} onClick={()=>choose(kind)}>
          <Icon/><span>{label}</span><b>{scenes.length}</b>
        </button>;
      })}</div>
      <small>Busque no arquivo para montar um resumo com os resultados.</small>
    </>}
  </div>;
}
