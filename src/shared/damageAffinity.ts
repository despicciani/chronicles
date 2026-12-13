export type SingleAffinity = 'normal' | 'immune' | 'resistant' | 'vulnerable';
type Portion = { weight:number; affinity:SingleAffinity; type?:string };
export type HitAffinity = SingleAffinity | { portions: Portion[] };
export type DamageShare = {type:string; affinity:SingleAffinity; before:number; after:number};

// Allocate cumulative shares so the rounded portions add back up to the roll.
export function damageShares(amount:number, portions:Portion[]):DamageShare[]{
  const totalWeight=portions.reduce((sum,part)=>sum+part.weight,0);
  let weight=0;
  let allocated=0;
  return portions.map(({type,weight:part,affinity},i)=>{
    weight+=part;
    const cumulative=Math.round(amount*weight/totalWeight);
    const before=cumulative-allocated;
    allocated=cumulative;
    return {type:type||'Parte '+(i+1),affinity,before,after:adjustedDamage(before,affinity)};
  });
}

export function adjustedDamage(amount: number, affinity: HitAffinity): number {
  if (typeof affinity === 'object') {
    return damageShares(amount,affinity.portions).reduce((sum,part)=>sum+part.after,0);
  }
  if (affinity === 'immune') return 0;
  if (affinity === 'resistant') return Math.floor(amount / 2);
  if (affinity === 'vulnerable') return amount * 2;
  return amount;
}
