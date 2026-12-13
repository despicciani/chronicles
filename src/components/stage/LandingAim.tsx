import { ShieldAlert, Ban, Footprints, Sparkles } from 'lucide-react';
import type {Landing} from '../../shared/landingPreview';
import { TokenPortrait } from '../TokenPortrait';

export function LandingAim({landing, cellPx, danger}:{landing:Landing; cellPx:number; danger:boolean}) {
  const {token, hero, size, from, to, jumping, valid} = landing;
  const x = from.x*cellPx, y = from.y*cellPx;
  const dx = to.x*cellPx, dy = to.y*cellPx;
  const diameter = size*cellPx;
  const radius = diameter/2;
  const accent = valid ? jumping ? '#f2cb84' : '#9cdeea' : '#ff9c85';
  const path = jumping
    ? 'M'+x+' '+y+' Q'+(x+dx)/2+' '+(Math.min(y,dy)-cellPx*.94)+' '+dx+' '+dy
    : 'M'+x+' '+y+' L'+dx+' '+dy;
  const Icon = valid ? jumping ? Footprints : Sparkles : Ban;
  const badge = Math.max(15, Math.min(23, diameter*.42));
  return <div className="absolute inset-0 pointer-events-none z-35" data-landing={valid?'valid':'invalid'}>
    <svg width="100%" height="100%" className="absolute overflow-visible" fill="none" aria-hidden="true">
      <path d={path} stroke="#140f10" strokeWidth={4} opacity=".65"/>
      <path d={path} stroke={accent} strokeWidth={2} strokeDasharray={jumping?'7 5':'2 5'} strokeLinecap="round"/>
      <g transform={`translate(${dx} ${dy})`} stroke={accent}>
        <circle r={radius} fill={valid?'#10171ecc':'#541c1944'} strokeWidth={1.5}/>
        {[0,90,180,270].map(a=><path key={a} transform={`rotate(${a}) translate(0 ${-radius})`}
          d="M-6 -2 L0 -6 6 -2 M0 -3 V1" strokeWidth={1.5}/>)}
      </g>
    </svg>
    <div data-landing-point className="absolute" style={{left:dx-radius,top:dy-radius,width:diameter,height:diameter}}>
      {danger && <span className="area-danger" aria-label="Risco de fogo amigo"><ShieldAlert size={16}/></span>}
    </div>
    {valid && diameter>=22 && <div className="absolute opacity-65" style={{left:dx-radius+4,top:dy-radius+4}}>
      <TokenPortrait name={token.name} imageUrl={hero?.portraitUrl || token.imageUrl}
        playerColor={hero?.playerColor || token.color} frameStyle={hero?.tokenFrameStyle || token.frameStyle || 'gold'}
        sizePx={diameter-8}/>
    </div>}
    <Icon className="absolute rounded-full" size={badge} aria-hidden="true"
      style={{left:dx-badge/2,top:dy+radius-badge*.7,background:'#151115',color:accent,border:'1px solid',padding:3}}/>
  </div>;
}
