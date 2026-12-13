import {useEffect,useRef,useState} from 'react';
import './flightMark.css';

export function FlightMark({elevated,prone}:{elevated:boolean;prone:boolean}){
  const flying=useRef(elevated);
  const [landing,show]=useState(false);
  useEffect(()=>{
    const justLanded=flying.current&&!elevated;
    flying.current=elevated;
    if(!justLanded||prone){show(false);return}
    show(true);
    const timer=window.setTimeout(()=>show(false),950);
    return ()=>window.clearTimeout(timer);
  },[elevated,prone]);
  if(!elevated&&(!landing||prone))return null;
  return <>
    {elevated&&<span className="token-flight-shadow" aria-label="Em voo"/>}
    <svg className="flight-mark" data-state={elevated?'air':'land'} viewBox="0 0 120 60" aria-label={elevated?'No ar':'Pouso'}>
      <g fill="none" strokeLinecap="round">
        <ellipse cx="60" cy="38" rx="37" ry="8" stroke="#b3dfef" strokeDasharray="52 24 23 19"/>
        <ellipse cx="60" cy="38" rx="46" ry="11" stroke="#82c3db" strokeDasharray="23 15 36 22"/>
      </g>
      {[false,true].map(right=><g key={String(right)} transform={right?'translate(120 0) scale(-1 1)':undefined}>
        <path d="M32 30Q14 25 7 7Q20 15 29 15L35 22L16 14L32 25Z" fill="#cae4e9" stroke="#20353e"/>
        <path d="M30 35Q18 33 12 22L29 29Z" fill="#94c4d5" stroke="#20353e"/>
      </g>)}
    </svg>
  </>;
}
