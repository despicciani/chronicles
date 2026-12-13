import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {forecast,oddsText} from '../shared/rollForecast';
import type {RollAdvantageMode} from '../shared/rulesEngine';
import './diceOdds.css';

const names={normal:'Normal',advantage:'Vantagem',disadvantage:'Desvantagem'};
const clamp=(n:number)=>Math.min(999,Math.max(0,n));
type Props={formula:string;mode:RollAdvantageMode;dc:string;onApply:(n:number)=>void;onCancel:()=>void};

export function DiceOdds({formula,mode,dc,onApply,onCancel}:Props){
  const panel=useRef<HTMLElement>(null);
  const curves=useMemo(()=>{
    const base=forecast(formula,'normal',undefined,true)!;
    const modes:RollAdvantageMode[]=base.hasMode?['disadvantage','normal','advantage']:['normal'];
    return modes.map(key=>{
      const report=key==='normal'?base:forecast(formula,key,undefined,true)!;
      const dist=report.distribution;
      const groups=Math.min(36,dist?.length||0);
      const bars=Array.from({length:groups},(_,i)=>{
        const start=Math.floor(i*dist!.length/groups);
        const end=Math.floor((i+1)*dist!.length/groups);
        let mass=0;
        for(let j=start;j<end;j++)mass+=dist![j];
        return {from:base.min+start,to:base.min+end-1,mass};
      });
      return {key,...report,bars};
    });
  },[formula]);
  const [view,preview]=useState(mode);
  const current=curves.find(c=>c.key===view)||curves[0];
  const {min,max,bars}=current;
  const [target,set]=useState(dc===''?clamp(Math.round(current.mean)):Number(dc));
  const low=Math.min(clamp(min),Number(dc||999));
  const high=Math.max(clamp(max+1),Number(dc||0));
  const peak=Math.max(...bars.map(b=>b.mass));
  useLayoutEffect(()=>{panel.current?.scrollIntoView({block:'nearest'})},[]);
  return <section className="dice-odds" ref={panel} aria-label="Simular dificuldade">
    <header><strong>Chance de sucesso</strong><b>CD {target}</b>
      <button type="button" aria-label="Fechar sem alterar a CD" onClick={onCancel}><X/></button>
    </header>
    <div className="odds-comparison" aria-live="polite">
      {curves.map(c=>{
        const chance=target<=min?1:target>max?0:c.distribution?.reduce((sum,p,i)=>i+min>=target?sum+p:sum,0);
        return <button type="button" key={c.key} aria-pressed={c===current} onClick={()=>preview(c.key)}
          title={'Simular '+names[c.key].toLowerCase()+' sem alterar a rolagem'}>{names[c.key]}
          <b>{chance===undefined?'—':oddsText(Math.min(1,chance))}</b></button>;
      })}
    </div>
    {bars.length?<><div className="odds-bars" aria-label="Escolha um resultado para simular a CD">
      {bars.map(({from,to,mass},i)=><button key={from} type="button"
        title={(from===to?String(from):from+' a '+to)+' · '+oddsText(mass)}
        aria-label={'Simular CD '+clamp(from)} disabled={to<0||from>999} tabIndex={-1}
        data-clears={from>=target?'yes':to<target?'no':'some'} onClick={()=>set(Math.min(high,Math.max(low,from)))}>
        <i style={{height:Math.max(3,mass/peak*100)+'%',animationDelay:i*8+'ms'}}/>
      </button>)}
    </div><div className="odds-scale"><span>{min}</span><span>{names[current.key]}</span><span>{max}</span></div></>:
      <p>Fórmula extensa demais para traçar a distribuição.</p>}
    <input aria-label="Dificuldade simulada" type="range" min={low} max={high} value={target} onChange={e=>set(Number(e.target.value))}/>
    <footer><span>Prévia · só altera a CD</span><button type="button" onClick={()=>onApply(target)}>Usar CD {target}</button></footer>
  </section>;
}
