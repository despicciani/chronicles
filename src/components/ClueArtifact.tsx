import {ClueLens,type Margins} from './ClueLens';
import { Feather, ZoomIn } from 'lucide-react';
import { useState } from 'react';
import type { HandoutPayload } from '../shared/types';
import './clue-artifact.css';

export function ClueArtifact({ title, text, imageUrl, presentation, margins }: Pick<HandoutPayload, 'title' | 'text' | 'imageUrl' | 'presentation'>&{margins?:Margins}) {
  const [zoom, setZoom] = useState(false);
  const style = presentation || (imageUrl ? 'engraving' : 'letter');
  return <article className="clue-artifact" data-style={style}>
    {style === 'letter' && <div className="clue-seal" aria-hidden="true"><Feather size={19}/></div>}
    {title && <h3>{title}</h3>}
    {imageUrl && <figure>
      <button className="lens-open" type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>
        <ZoomIn size={15}/> Ampliar imagem{margins?.pins.length?' · '+margins.pins.length+(margins.pins.length===1?' marca':' marcas'):''}
      </button>
      <div><img src={imageUrl} alt={title || 'Ilustração da pista'} onClick={()=>setZoom(true)}/></div>
      {zoom&&<ClueLens key={imageUrl} title={title||'Ilustração da pista'} src={imageUrl} close={()=>setZoom(false)} margins={margins}/>}
    </figure>}
    {text && <p>{text}</p>}
  </article>;
}
