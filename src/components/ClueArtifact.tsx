import { Feather, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import type { HandoutPayload } from '../shared/types';
import './clue-artifact.css';

export function ClueArtifact({ title, text, imageUrl, presentation }: Pick<HandoutPayload, 'title' | 'text' | 'imageUrl' | 'presentation'>) {
  const [zoom, setZoom] = useState(false);
  const style = presentation || (imageUrl ? 'engraving' : 'letter');
  return <article className="clue-artifact" data-style={style}>
    {style === 'letter' && <div className="clue-seal" aria-hidden="true"><Feather size={19}/></div>}
    {title && <h3>{title}</h3>}
    {imageUrl && <figure data-zoom={zoom}>
      <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
        {zoom ? <ZoomOut size={14}/> : <ZoomIn size={14}/>} {zoom ? 'Reduzir imagem' : 'Ampliar imagem'}
      </button><div tabIndex={zoom ? 0 : undefined}><img src={imageUrl} alt={title || 'Ilustração da pista'}/></div>
    </figure>}
    {text && <p>{text}</p>}
  </article>;
}
