import {useId,useMemo} from 'react';
import {waveSteps,type WaveStep,type SurfaceElement,type WaveCell} from '../../shared/surfaceWave';

const inks={
  spark:['#739dff','#7af2ff','#fffbd1'],
  ice:['#4ca6d6','#96e6ff','#efffff'],
  flame:['#ff4818','#ff932d','#fff5ab'],
  steam:['#88abbd','#d8e4e3','#fff6e3'],
};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const unit=(n:number)=>Math.round(n*1000)/1000;
const xy=(x:number,y:number)=>unit(x)+' '+unit(y);
const noise=(n:number)=>{const a=Math.sin(n*91.733)*14375.19;return a-Math.floor(a)};

function Arc({step,p,seed}:{step:WaveStep;p:number;seed:number}) {
  const {dx,dy}=step;
  let d='';
  const phase=Math.floor(p*12);
  // Incoming fork travels from the previous tile. Only neighbouring cells are connected.
  if(dx || dy){
    const end=clamp(p*6);
    d='M'+xy(-dx,-dy);
    for(let j=1;j<=8;j++){
      const s=Math.min(end,j/8), offset=s===1?0:(noise(seed+phase*9+j)-.5)*.34;
      d+='L'+xy(dx*(s-1)-dy*offset,dy*(s-1)+dx*offset);
      if(s===end)break;
    }
  }
  for(let i=0;i<5;i++){
    const a=6.28*(i/5+noise(seed))+phase*.23;
    const c=Math.cos(a),s=Math.sin(a);
    const r=(.22+.3*noise(seed+i+phase))*clamp(p*8)*(1-.6*p);
    d+='M0 0L'+xy(c*r*.52,s*r*.52)+'l'+xy(-s*.085,c*.085)+'L'+xy(c*r,s*r);
  }
  return <>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#5a75ff" strokeWidth=".17" opacity=".26"/>
      <path d={d} stroke="#67daff" strokeWidth=".079" opacity=".85"/>
      <path d={d} stroke="#fffef3" strokeWidth=".032"/>
    </g>
    <circle r={.11*(1-p)} fill="#fff9e1"/>
  </>;
}

function Crystal({p,seed}:{p:number;seed:number}){
  const growth=1-(1-clamp(p*3))**3;
  return <g transform={'rotate('+Math.floor(60*noise(seed))+') scale('+growth+')'}>
    {Array.from({length:6},(_,i)=>{
      const length=.27+noise(seed+i)*.26;
      return <g key={i} transform={'rotate('+i*60+')'}>
        <path d={'M0 0L-.083 -.18 0 -'+length+' .083 -.18Z'} fill="#5bbedf" stroke="#cff8ff" strokeWidth=".018"/>
        <path d={'M0 0V-'+length+'L.083 -.18Z'} fill="#edffff" opacity=".87"/>
        <path d="M-.105 -.31L0 -.205 .105 -.31" fill="none" stroke="#cef6ff" strokeWidth=".025"/>
      </g>;
    })}
    <circle r={.10+.33*p} stroke="#f8ffff" strokeWidth=".022" fill="none" opacity={1-p}/>
  </g>;
}

function Flare({p,seed}:{p:number;seed:number}){
  const size=Math.sin(Math.PI*Math.pow(p,.68));
  return <g>
    {[-1,1,0].map(i=>{
      const bend=Math.sin(p*9+seed+i)*.14;
      const h=size*(i ? .66 : 1)+.04;
      return <g key={i} transform={'translate('+xy(i*.2,.35-p*.38)+') scale('+xy(size,h)+')'}>
        <path fill={i?'#f35323':'#ff9322'} d={'M0 0C-.4 -.1 .06 -.46 '+xy(bend,-.82)+' C.35 -.34 .29 .01 0 0Z'}/>
        <path fill={i?'#ffb02e':'#fff2ab'} d="M0 0Q-.2 -.12 .025 -.45Q.22 -.09 0 0"/>
      </g>;
    })}
    {[0,1,2,3].map(i=><circle key={i} cx={(noise(seed+i)-.5)*p} cy={.12-p*(.42+.45*noise(seed+i*17))}
      r={.032*(1-p)} fill="#fff6b7"/>)}
  </g>;
}

function Mist({p,seed}:{p:number;seed:number}){
  return <>
    <ellipse rx={.44*p} ry={.18*p} cy=".22" stroke="#d1eff3" strokeWidth=".028" fill="none"/>
    {[-1,0,1].map(i=>{
      const x=i*.19+.1*Math.sin(seed+p*6+i),y=.28-p*(.58+.33*noise(seed+i));
      return <g key={i} transform={'translate('+xy(x,y)+') scale('+(.3+p)+')'}>
        <circle r=".23" fill="#e6e5dd" opacity=".42"/>
        <path d="M-.2 .06C-.33 -.23 .14 -.36 .18 -.1Q.2 .04 .04 .035" stroke="#fffdf8" strokeWidth=".022" fill="none"/>
      </g>;
    })}
  </>;
}

export function SurfaceWave({cells,element,t,visible}:{cells:WaveCell[];element:SurfaceElement;t:number;visible?:(key:string)=>boolean}) {
  const id='surface-'+useId().replace(/:/g,'');
  const steps=useMemo(()=>waveSteps(cells,visible),[cells,visible]);
  if (!steps.length) return null;
  const maxDepth=steps.at(-1)!.depth;
  const interval=Math.min(.079,.51/Math.max(1,maxDepth));
  const [outer,mid,inner]=inks[element];
  const Shape=element==='ice'?Crystal:element==='steam'?Mist:Flare;
  return <g data-wave={element}>
    <defs>
      <radialGradient id={id}>
        <stop stopColor={inner} stopOpacity=".77"/><stop offset=".48" stopColor={mid} stopOpacity=".5"/>
        <stop offset="1" stopColor={outer} stopOpacity="0"/>
      </radialGradient>
      <clipPath id={id+'-edge'}><path d={steps.map(s=>'M'+s.x+' '+s.y+'h1v1h-1Z').join('')}/></clipPath>
    </defs>
    <g clipPath={'url(#'+id+'-edge)'}>
      {steps.map((step,i)=>{
        const {x,y,depth}=step;
        const seed=(x+1)*13+(y+1)*43;
        const p=(t-interval*depth)/(1-maxDepth*interval);
        if(p<0 || p>=1)return null;
        const fade=clamp((1-p)*2.2)*clamp(p*18);
        return <g key={i} transform={'translate('+xy(x+.5,y+.5)+')'} opacity={fade}>
          <circle r={.37+.42*clamp(p*4)} fill={'url(#'+id+')'} opacity={1-p*.62}/>
          {element==='spark'?<Arc step={step} seed={seed} p={p}/>:<Shape seed={seed} p={p}/>}
        </g>;
      })}
    </g>
  </g>;
}
