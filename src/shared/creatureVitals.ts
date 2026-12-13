import type {CampaignState,CombatState,MapToken} from './types';

export type CreatureScope={kind:'npc'|'monster';id:string;tokenId?:string};
export type CreatureStat='maxHp'|'defense';

function matches(t:MapToken,scope:CreatureScope){
  return t.type===scope.kind && t.referenceId===scope.id && (!scope.tokenId||t.id===scope.tokenId);
}

export function creatureStatPlan(c:CampaignState,scope:CreatureScope,stat:CreatureStat,value:number){
  const model=scope.kind==='npc'?c.npcs.find(n=>n.id===scope.id):c.compendium.monsters.find(m=>m.id===scope.id);
  if(!model)return;
  const tokens=c.maps.filter(m=>!scope.tokenId||m.id===c.activeMapId).flatMap(m=>m.tokens.filter(t=>matches(t,scope)));
  if(scope.tokenId&&!tokens.length)return;
  const affected=tokens.filter(t=>stat==='maxHp'&&t.hp>value);
  return {
    count:tokens.length, affected:affected.length,
    loss:affected.reduce((sum,t)=>sum+t.hp-value,0),
    stamp:JSON.stringify([c.id,scope,stat,value,model[stat],tokens.map(t=>[t.id,t[stat],stat==='maxHp'&&t.hp>value?t.hp:null])])
  };
}

// The map token owns current HP. Reuse its clamped value in active and suspended encounters.
export function editCreatureStat(c:CampaignState,scope:CreatureScope,stat:CreatureStat,value:number,stamp:string){
  if(!Number.isSafeInteger(value)||value<1||!stamp||creatureStatPlan(c,scope,stat,value)?.stamp!==stamp)return c;
  const changed=new Map<string,MapToken>();
  const maps=c.maps.map(m=>{
    if(scope.tokenId&&c.activeMapId!==m.id)return m;
    let dirty=false;
    const tokens=m.tokens.map(t=>{
      if(!matches(t,scope))return t;
      dirty=true;
      const next=stat==='maxHp'?{...t,maxHp:value,hp:Math.min(value,t.hp)}:{...t,defense:value};
      changed.set(t.id,next);
      return next;
    });
    return dirty?{...m,tokens}:m;
  });
  const sync=(combat:CombatState)=>({...combat,combatants:combat.combatants.map(cb=>{
    const t=cb.tokenId&&changed.get(cb.tokenId);
    if(!t||cb.type==='character')return cb;
    return stat==='defense'?{...cb,defense:value}:{...cb,maxHp:value,hp:t.hp};
  })});
  const boss=c.activeBoss;
  const bossToken=boss&&changed.get(boss.tokenId||boss.id);
  return {...c,maps,combat:sync(c.combat),
    pausedMapCombats:c.pausedMapCombats&&Object.fromEntries(Object.entries(c.pausedMapCombats).map(([id,combat])=>[id,sync(combat)])),
    activeBoss:boss&&bossToken&&stat==='maxHp'?{...boss,hp:bossToken.hp,maxHp:value}:boss,
    npcs:!scope.tokenId&&scope.kind==='npc'?c.npcs.map(n=>n.id===scope.id?{...n,[stat]:value}:n):c.npcs,
    compendium:!scope.tokenId&&scope.kind==='monster'?{...c.compendium,
      monsters:c.compendium.monsters.map(m=>m.id===scope.id?{...m,[stat]:value}:m)}:c.compendium};
}
