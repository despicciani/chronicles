import type {CampaignState,CombatMvpSummary} from './types';

type Edit={title:string}|{pinned:boolean}|{skipXp:boolean};
export type ArchiveCommand={kind:'battle-archive';reportId:string;revision:number;edit:Edit};

export function pendingReward(report:CombatMvpSummary){
  return Boolean(report.reward?.eligible.length&&!report.reward.paid&&!report.reward.skipXp);
}

// Only prune at the next encounter, so the GM can still pin a just-paid older result.
export function rememberBattle(report:CombatMvpSummary,history:CombatMvpSummary[]=[]){
  return [report,...history.filter(r=>r.id!==report.id)]
    .filter((r,i)=>i<8||r.pinned||pendingReward(r));
}

export function editBattle(state:CampaignState,command:ArchiveCommand):CampaignState{
  const current=state.battleReports?.find(r=>r.id===command.reportId);
  if(!current)throw Error('O combate saiu do histórico.');
  if(command.revision!==(current.archiveRevision??0))throw Error('O registro mudou. Confira e tente novamente.');
  const next={...current,archiveRevision:command.revision+1};
  const edit=command.edit;
  if('title' in edit&&typeof edit.title==='string'){
    const title=edit.title.trim().replace(/\s+/g,' ');
    if(title.length>70)throw Error('O título pode ter até 70 caracteres.');
    next.title=title||undefined;
  }else if('pinned' in edit&&typeof edit.pinned==='boolean'){
    next.pinned=edit.pinned;
  }else if('skipXp' in edit&&typeof edit.skipXp==='boolean'&&current.reward?.eligible.length&&!current.reward.paid){
    next.reward={...current.reward,skipXp:edit.skipXp};
  }else throw Error('Esta opção não está mais disponível.');
  return {...state,battleReports:state.battleReports?.map(r=>r===current?next:r)};
}

function normalize(value:string){
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
}

export function matchesReport(r:CombatMvpSummary,query:string){
  const text=normalize([r.title,...r.participants.map(p=>p.name),...(r.reward?.paid?.recipients.map(h=>h.name)??[])].join(' '));
  return normalize(query).split(/\s+/).every(term=>text.includes(term));
}
