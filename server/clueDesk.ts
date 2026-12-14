import type {CampaignState,ConnectedPlayerInfo,HandoutPayload,ClueReceipt} from '../src/shared/types';

type Reader={player:string;hero?:string;name:string;gm?:boolean;opened?:boolean;closed?:boolean;revoked?:boolean};
type Dispatch={letter:HandoutPayload;readers:Reader[]};
type Member=ConnectedPlayerInfo;

function matches(r:Reader,m:Member){
  return !m.inLobby&&r.player===m.playerId&&!!r.gm===(m.role==='gm')&&(!r.hero||r.hero===m.characterId);
}

// Letters belong to a single live room. Never put the private text or the recipients in a campaign snapshot.
export class ClueDesk{
  private sent:Dispatch[]=[];
  private ids=new Set<string>();
  clear(){this.sent=[];this.ids.clear();}

  send(c:CampaignState,letter:HandoutPayload,members:Member[]){
    if(!letter?.id||!(letter.title?.trim()||letter.text?.trim()||letter.imageUrl?.trim()))throw Error('Escreva uma pista ou escolha uma imagem.');
    if(this.ids.has(letter.id))return;
    const readers:Reader[]=[];
    const players=members.filter(m=>!m.inLobby&&m.role==='player');
    const ids=letter.recipientCharacterIds;
    const name=letter.targetPlayerName?.trim().toLowerCase();
    if(ids!==undefined){
      if(!Array.isArray(ids)||!ids.length)throw Error('Selecione um herói.');
      for(const id of new Set(ids)){
        const h=c.characters.find(h=>h.id===id);
        if(!h?.ownerPlayerId)throw Error((h?.name||'Herói')+' está sem jogador. Confira os destinatários.');
        readers.push({hero:id,player:h.ownerPlayerId,name:h.name});
      }
    }else{
      for(const m of players){
        if(name&&![m.playerName,m.characterName].some(n=>n?.trim().toLowerCase()===name))continue;
        if(readers.some(r=>r.player===m.playerId))continue;
        if(name&&!c.characters.some(h=>h.id===m.characterId&&h.ownerPlayerId===m.playerId))continue;
        readers.push({player:m.playerId,hero:name?m.characterId:undefined,name:m.characterName||m.playerName});
      }
      if(name&&readers.length!==1)throw Error('Escolha o herói pelo nome na lista de destinatários.');
      if(!readers.length)throw Error('Nenhum jogador na mesa. Escolha um herói para deixar a pista pendente.');
    }
    for(const m of members)if(m.role==='gm'&&!m.inLobby&&!readers.some(r=>r.gm&&r.player===m.playerId))
      readers.push({gm:true,player:m.playerId,name:m.playerName});
    this.sent.push({letter,readers});
    this.ids.add(letter.id);
  }

  reconcile(c:CampaignState){
    let changed=false;
    for(const {readers} of this.sent)for(const r of readers){
      if(!r.closed&&!r.revoked&&r.hero&&!c.characters.some(h=>h.id===r.hero&&h.ownerPlayerId===r.player)){
        r.revoked=true;
        changed=true;
      }
    }
    return changed;
  }

  inbox(m:Member){
    return this.sent.flatMap(({letter,readers})=>{
      const r=readers.find(r=>matches(r,m)&&!r.closed&&!r.revoked);
      if(!r)return [];
      return [r.hero?{...letter,recipientCharacterIds:[r.hero],targetPlayerName:undefined}:letter];
    });
  }

  mark(m:Member,id:string,action:'opened'|'closed'){
    const first=this.inbox(m)[0];
    if(!first||first.id!==id)return false;
    const dispatch=this.sent.find(d=>d.letter.id===id)!;
    const reader=dispatch.readers.find(r=>matches(r,m)&&!r.revoked&&!r.closed);
    if(!reader||reader[action])return false;
    reader[action]=true;
    if(dispatch.readers.every(r=>r.closed||r.revoked)){
      dispatch.letter={...dispatch.letter,text:undefined,imageUrl:undefined};
      this.sent=this.sent.filter((d,i)=>i>=this.sent.length-12||d.readers.some(r=>!r.closed&&!r.revoked));
    }
    return true;
  }

  receipts(members:Member[]):ClueReceipt[]{
    return this.sent.slice().reverse().map(({letter,readers})=>({
      id:letter.id,title:letter.title?.trim()||'Pista sem título',sentAt:letter.sentAt,
      recipients:readers.filter(r=>!r.gm).map(r=>({
        name:r.name,status:r.revoked?'revoked':r.closed?'closed':!members.some(m=>matches(r,m))?'away':r.opened?'opened':'queued'
      }))
    }));
  }
}
