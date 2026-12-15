import type {Character,ConnectedPlayerInfo} from './types';

export function heroSeat(hero:Character,playerId:string,players:Iterable<ConnectedPlayerInfo>){
  const owner=hero.ownerPlayerId;
  // Presence in the menu (or a GM inspecting a sheet) is not control of a hero.
  const holder=Array.from(players).find(p=>!p.inLobby&&p.role==='player'&&p.playerId!==playerId&&
    (owner?p.playerId===owner:p.characterId===hero.id));
  if(holder)return {kind:'busy',name:holder.playerName||hero.playerName} as const;
  if(owner&&owner!==playerId)return {kind:'reserved',name:hero.playerName||'Jogador anterior'} as const;
  return {kind:'available',name:hero.playerName} as const;
}

// A player's old export must not replace progress already on this table.
export function matchingHero(heroes:Character[],hero:Character,playerId:string){
  const vault=hero.vaultId||hero.id;
  return heroes.find(h=>h.id===hero.id || (vault&&(h.vaultId||h.id)===vault) ||
    (h.ownerPlayerId===playerId&&h.name.trim().toLowerCase()===hero.name.trim().toLowerCase()));
}
