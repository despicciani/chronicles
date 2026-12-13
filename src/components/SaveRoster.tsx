import {useState,type ReactNode} from 'react';
import {Hourglass, List, ShieldCheck, ShieldX, UserRound} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {saveController,waitsForInspiration} from '../shared/tacticalSaves';
import type {TacticalSavePrompt,TacticalSaveTargetEntry} from '../shared/types';
import {saveReceipt,type SaveReceipt} from './SaveVerdict';
import {InspirationChoice} from './InspirationChoice';
import {LegendaryChoice} from './LegendaryChoice';
import {DuelImpact} from './DuelImpact';
import './save-roster.css';

// A stable ref scrolls only when a receipt opens, never on unrelated campaign updates.
function revealBreakdown(node:HTMLDivElement|null){
  const row=node?.parentElement;
  const list=row?.parentElement;
  if(!node||!row||!list)return;
  const view=list.getBoundingClientRect();
  const bottom=node.getBoundingClientRect().bottom-view.bottom;
  if(bottom>0)list.scrollTop+=Math.min(bottom,Math.max(0,row.getBoundingClientRect().top-view.top));
}

type Props={
  prompt:TacticalSavePrompt;
  children:(entry:TacticalSaveTargetEntry,owner:ReactNode,receipt:SaveReceipt)=>ReactNode;
};
export function SaveRoster({prompt,children}:Props){
  const {role,campaign,connectedPlayers,myCharacter,rollAllPendingSaveTargets}=useCampaignFields(
    'role','campaign','connectedPlayers','myCharacter','rollAllPendingSaveTargets');
  const [filter,setFilter]=useState('all');
  const [expanded,expand]=useState<string>();
  const gm=role==='gm';
  const rows=prompt.targets.map(entry=>{
    const hero=campaign.characters.find(h=>h.id===entry.characterId);
    const mine=!gm&&!!myCharacter&&myCharacter.id===entry.characterId;
    const controller=gm&&saveController(hero,connectedPlayers);
    const held=entry.status==='failed'&&!entry.applied&&waitsForInspiration(false,hero);
    const group=held?'pending':entry.status;
    const away=gm&&entry.status==='pending'&&!controller;
    const owner=mine?'Seu herói':gm&&hero?controller?controller.playerName||'Na mesa':hero.ownerPlayerId?'Jogador offline':'Mestre':null;
    const receipt=saveReceipt(prompt,entry,campaign,gm,expanded===entry.tokenId,
      ()=>expand(id=>id===entry.tokenId?undefined:entry.tokenId));
    return {entry,mine,group,away,owner,held,receipt};
  });
  if(!gm)rows.sort((a,b)=>Number(b.mine)-Number(a.mine));
  const away=rows.filter(r=>r.away).length;
  const groups=[
    {key:'all',label:'Todos',Icon:List},
    {key:'pending',label:'Pendentes',Icon:Hourglass},
    {key:'passed',label:'Passaram',Icon:ShieldCheck},
    {key:'failed',label:'Falharam',Icon:ShieldX}
  ];
  const selected=rows.some(r=>r.group===filter)?filter:'all';
  const many=rows.length>1;
  return <div className="save-roster">
    {many&&<div className="save-filters" role="group" aria-label="Filtrar salvaguardas">
      {groups.map(({key,label,Icon})=>{
        const n=key==='all'?rows.length:rows.filter(r=>r.group===key).length;
        return <button type="button" key={key} data-filter={key} disabled={!n} aria-pressed={selected===key}
          onClick={()=>setFilter(key)}><Icon size={13}/>{label} <b>{n}</b></button>
      })}
    </div>}
    <div className="save-entries" key={selected} data-no-drag="true">
      {rows.filter(r=>selected==='all'||r.group===selected).map(({entry,mine,group,owner,held,receipt})=>
        <div key={entry.tokenId} data-result={group} data-mine={mine} className="save-entry">
          {children(entry,<>{many&&owner&&<small className="save-owner"><UserRound size={11}/>{owner}</small>}
            {held&&!mine&&!gm&&<small className="save-inspiration-choice">Decidindo Inspiração</small>}
            {!!entry.inspirationHistory?.length&&<small className="save-inspiration-choice">
              Anterior · {entry.inspirationHistory.join(' → ')}</small>}</>,receipt)}
          {held&&(gm||mine)&&<InspirationChoice prompt={prompt} target={entry}/>}
          {gm&&entry.status==='failed'&&prompt.kind!=='concentration'&&
            <LegendaryChoice prompt={prompt} tokenId={entry.tokenId} reveal={revealBreakdown}/>}
          {receipt.expanded&&receipt.impact&&<div className="save-breakdown" ref={revealBreakdown}>
            <DuelImpact impact={receipt.impact}/>
          </div>}
        </div>
      )}
    </div>
    {many&&away>0&&<button type="button" className="save-absent" onClick={()=>rollAllPendingSaveTargets({promptId:prompt.id,absentOnly:true})}>
      Rolar ausentes ({away}) <small>Preserva os testes dos jogadores na mesa</small>
    </button>}
  </div>
}
