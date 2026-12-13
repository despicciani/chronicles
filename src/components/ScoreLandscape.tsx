import React from 'react';

const spruce = 'M0 0l-4 9 2-1-5 8 4-2-6 10h18l-6-10 4 2-5-8 2 1Z';
const trees = [[4,8,1.3],[21,17,.9],[37,13,1.2],[49,24,.65],[78,26,.5],[97,22,.8],[111,16,1.2],[127,14,1.1],[139,5,1.5],[158,4,1.8]];

// Single-colour engravings let the scene's ink and paper vary independently.
export function ScoreLandscape({scene}:{scene:string}){
  return <svg className="score-landscape" viewBox="0 0 160 42" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <circle cx={scene==='rain'?50:94} cy="16" r="10" fill="currentColor" opacity=".6"/>
    <path d="M0 20l24-10 16 12 22-8 14 6 19-4 12 4 17-12 16 7 20-6v33H0Z" fill="currentColor" opacity=".28"/>
    <path d="M0 28l18-9 18 5 24-3 20 7 24-4 14 3 21-10 21 6v20H0Z" fill="var(--ink)" opacity=".65"/>
    {scene==='tavern'?<g fill="var(--ink)">
      <path d="M15 40V25l20-15 13 10L68 3l14 13V6h6v14l15 12H90v10ZM115 42v-9l16-14 21 13v10Z"/>
      <path fill="currentColor" d="M30 26h3v6h-3Zm5 0h3v6h-3Zm28-7h4v7h-4Zm6 0h4v7h-4Zm9 10h4v6h-4Zm49 2h5v5h-5Z"/>
      <path className="chimney" d="M85 6q6-2 1-4t5-4" fill="none" stroke="currentColor" strokeWidth="2"/>
    </g>:scene==='dungeon'?<g fill="var(--ink)">
      {[0,40,80,120].map(x=><path key={x} transform={'translate('+x+')'} d="M0 42V0h40v42h-6V24Q34 13 20 6 6 13 6 24v18Z"/>)}
      <path d="M0 42V31h17v3h24v3h22v3h22v2Z" fill="currentColor" opacity=".6"/>
      <path d="M109 26q-6-3 0-9 6 6 0 9" fill="currentColor"/>
    </g>:scene==='boss'?<g fill="var(--ink)">
      <path d="M0 42V29l29 4 18-7 8 1V12h-2l7-11 7 11h-2v9h6v-7h4v-4h4v4h4v-4h4v4h4v9h6v-7h-2l6-10 6 10h-2v13l22 6 33-8v15Z"/>
      <path fill="currentColor" d="M59 14h2v4h-2Zm42 5h2v5h-2ZM77 34v-7q3-8 6 0v7Z"/>
      <path d="M84 10V1l-11 3 11 2" stroke="currentColor" fill="currentColor"/>
    </g>:<g fill="var(--ink)">{trees.map(([x,y,s])=><path key={x} d={spruce} transform={'translate('+x+' '+y+') scale('+s+')'}/>)}</g>}
    <path fill="var(--ink)" d="M0 34Q53 42 82 37T160 33v10H0Z"/>
    {scene==='rain'?<path className="score-rain" stroke="currentColor" opacity=".55" d={Array.from({length:37},(_,i)=>'M'+(i*17%164)+' '+(i*13%42-7)+'l-3 8').join('')}/>:
      <g className="score-motes" fill="currentColor">{[18,44,51,92,116,133,144].map(x=><circle key={x} cx={x} cy={x*13%24+9} r=".9"/>)}</g>}
  </svg>;
}
