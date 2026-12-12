import type {CampaignState,Combatant,MapToken,UserRole} from './types';

// A revealed card cannot make a hidden miniature public. Discovery is per
// character, and old discovery lists do not override a later private card.
export function seesInitiative(combatant:Pick<Combatant,'isHidden'>,
  token:Pick<MapToken,'isHidden'|'visibleToCharacterIds'>|undefined,role:UserRole,viewer?:string){
  if(role==='gm')return true;
  if(token?.isHidden)return !!viewer&&!!token.visibleToCharacterIds?.includes(viewer);
  return !combatant.isHidden;
}

// Only the active slot needs a placeholder. No token, initiative roll, owner,
// stats, effects or identifying colours travel with a concealed turn.
export const privateTurnId='@chronicles/private-turn';
export function privateTurn():Combatant{
  return {id:privateTurnId,type:'monster',name:'Combatente oculto',initiative:0,
    hp:0,maxHp:0,defense:0,speedMeters:0,remainingMoveMeters:0,actionAvailable:false,
    bonusActionAvailable:false,reactionAvailable:false,isHidden:true,color:'#888',effects:[]};
}

export function playerInitiative(state:CampaignState,viewers:Set<string>){
  const combat=state.combat;
  const current=combat.combatants[combat.currentTurnIndex];
  const tokens=new Map(state.maps.find(m=>m.id===state.activeMapId)?.tokens.map(t=>[t.id,t]));
  const combatants:Combatant[]=[];
  let currentTurnIndex=0;
  for(const cb of combat.combatants){
    const token=cb.tokenId?tokens.get(cb.tokenId):undefined;
    if(cb===current)currentTurnIndex=combatants.length;
    if(seesInitiative(cb,token,'player')||token?.isHidden&&token.visibleToCharacterIds?.some(id=>viewers.has(id))){
      combatants.push(cb);
    }else if(cb===current&&combat.active)combatants.push(privateTurn());
  }
  const ids=new Set(combatants.map(cb=>cb.id));
  const next=combat.combatants[(combat.currentTurnIndex+1)%combat.combatants.length];
  const controls=current&&((current.type==='character'&&current.referenceId&&viewers.has(current.referenceId))||
    (current.controlledByCharacterId&&viewers.has(current.controlledByCharacterId)));
  const privateSuccessor=(!combat.active||!controls||!ids.has(current.id)||!next||ids.has(next.id))?undefined:
    next===combat.combatants[0]?'next-round' as const:'same-round' as const;
  return {...combat,privateSuccessor,combatants,currentTurnIndex:Math.min(currentTurnIndex,Math.max(0,combatants.length-1)),
    revisitedTurns:combat.revisitedTurns?.filter(key=>ids.has(key.slice(key.indexOf('/')+1)))};
}
