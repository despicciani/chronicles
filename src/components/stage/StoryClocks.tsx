import {useRef,useState} from 'react';
import {Repeat2,Check,ChevronDown,Feather,Flag,Hourglass,Minus,Plus,RotateCcw,Trash2,X} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {maxSceneClocks,type ClockCommand} from '../../shared/storyClock';
import type {StoryClock,TacticalMap} from '../../shared/types';
import './story-clocks.css';

function useClockCommand(){
  const {runGmCommand}=useCampaignFields('runGmCommand');
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function send(cmd:ClockCommand){
    if(lock.current)return false;
    lock.current=true;setBusy(true);setError('');
    try{await runGmCommand(cmd);return true;}
    catch(e){setError(e instanceof Error?e.message:'Confira a conexão.');return false;}
    finally{lock.current=false;setBusy(false)}
  }
  return {send,busy,error};
}

function Meter({clock,gm}:{clock:StoryClock;gm:boolean}){
  const {send,busy,error}=useClockCommand();
  const full=clock.filled===clock.steps;
  const goal=clock.tone==='goal';
  const Icon=goal?Flag:Hourglass;
  const tick=(delta:1|-1)=>send({kind:'tick',id:clock.id,revision:clock.revision??0,delta});
  return <section className="scene-meter" data-goal={goal} data-full={full}>
    <div>
      <Icon size={16} aria-label={goal?'Objetivo':'Ameaça'}/>
      <strong>{clock.title}</strong>
      {clock.automatic&&<small className='clock-auto' title='Avança a cada nova rodada'><Repeat2 size={14}/> Rodada</small>}
      <small>{clock.filled}/{clock.steps}</small>
      {gm&&<>
        <button aria-label={'Recuar '+clock.title} disabled={busy||!clock.filled} onClick={()=>tick(-1)}><Minus/></button>
        <button aria-label={'Avançar '+clock.title} disabled={busy||full} onClick={()=>tick(1)}><Plus/></button>
      </>}
    </div>
    <div role="progressbar" aria-label={clock.title} aria-valuenow={clock.filled} aria-valuemax={clock.steps}>
      {Array.from({length:clock.steps},(_,i)=><i key={i} data-lit={i<clock.filled}/>)}
    </div>
    <span aria-live="polite">{full?(goal?'Objetivo alcançado':'A ameaça se concretizou'):clock.filled===clock.steps-1?'Falta uma etapa':''}</span>
    {error&&<small role="alert">{error}</small>}
  </section>;
}

export function ClockHud({clocks,gm,manage}:{clocks:StoryClock[];gm:boolean;manage:()=>void}){
  const [folded,fold]=useState(false);
  return <aside className="v-clock" aria-label="Relógios da cena">
    <header>
      <button aria-expanded={!folded} onClick={()=>fold(!folded)} title={folded?'Expandir relógios':'Recolher relógios'}>
        <ChevronDown/> {folded?'Relógios':'Nesta cena'}
        {folded&&clocks.map(c=><small key={c.id} title={c.title} data-done={c.filled===c.steps}>
          {c.filled===c.steps&&<Check/>}{c.filled}/{c.steps}
        </small>)}
      </button>
      {gm&&<button title="Gerenciar relógios" onClick={manage}><Feather/></button>}
    </header>
    {!folded&&clocks.map(c=><Meter key={c.id} clock={c} gm={gm}/>)}
  </aside>;
}

export function ClockDesk({map,clocks,close}:{map:TacticalMap;clocks:StoryClock[];close:()=>void}){
  const [title,name]=useState('');
  const [automatic,auto]=useState(false);
  const [steps,size]=useState(6);
  const [tone,setTone]=useState<'danger'|'goal'>('danger');
  const [confirm,ask]=useState<{clock:StoryClock;delta:'reset'|'remove'}>();
  const {send,busy,error}=useClockCommand();
  return <section className="v-index clock-desk">
    <header><Hourglass/>Relógios da cena<button onClick={close} aria-label="Fechar"><X/></button></header>
    <div className="v-form">
      <small>{map.name} · {clocks.length}/{maxSceneClocks} relógios visíveis neste mapa</small>
      {clocks.map(clock=><div className="clock-entry" key={clock.id}>
        <Meter clock={clock} gm/>
        {confirm?.clock.id===clock.id?<div>
          <button disabled={busy} onClick={()=>ask(undefined)}>Cancelar</button>
          <button disabled={busy} onClick={async()=>{
            await send({kind:'tick',id:clock.id,revision:confirm.clock.revision??0,delta:confirm.delta});ask(undefined);
          }}>{confirm.delta==='reset'?'Zerar etapas':'Retirar da cena'}</button>
        </div>:<div>
          <button disabled={busy} title={'Avançar por rodada · '+clock.title} aria-pressed={!!clock.automatic}
            onClick={()=>send({kind:'tick',id:clock.id,revision:clock.revision??0,delta:clock.automatic?'manual':'auto'})}><Repeat2/></button>
          <button disabled={!clock.filled||busy} title={'Reiniciar '+clock.title} onClick={()=>ask({clock,delta:'reset'})}><RotateCcw/></button>
          <button disabled={busy} title={'Retirar '+clock.title} onClick={()=>ask({clock,delta:'remove'})}><Trash2/></button>
        </div>}
      </div>)}
      {error&&<span role="alert">{error}</span>}
      {clocks.length<maxSceneClocks&&<form onSubmit={async e=>{
        e.preventDefault();
        if(title.trim()&&await send({kind:'clock',mapId:map.id,title,steps,tone,automatic}))close();
      }}>
        <div>
          <button type="button" aria-pressed={tone==='danger'} onClick={()=>setTone('danger')}><Hourglass/>Ameaça</button>
          <button type="button" aria-pressed={tone==='goal'} onClick={()=>setTone('goal')}><Flag/>Objetivo</button>
        </div>
        <label>O que acontece ao completar?<input required maxLength={48} value={title} onChange={e=>name(e.target.value)}
          placeholder={tone==='goal'?'O portal se abre':'A guarda chega ao portão'}/></label>
        <label className="clock-round"><input type="checkbox" checked={automatic} onChange={e=>auto(e.target.checked)}/>
          Avançar uma etapa a cada nova rodada neste mapa</label>
        <div>Etapas {[4,6,8,12].map(n=><button type="button" key={n} aria-pressed={steps===n} onClick={()=>size(n)}>{n}</button>)}
          <button className="v-gold" disabled={busy||!title.trim()}>Mostrar no mapa</button>
        </div>
      </form>}
    </div>
  </section>;
}
