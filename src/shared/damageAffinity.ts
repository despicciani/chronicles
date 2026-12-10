export type SingleAffinity = 'normal' | 'immune' | 'resistant' | 'vulnerable';
export type HitAffinity = SingleAffinity | { portions: { weight: number; affinity: SingleAffinity }[] };

export function adjustedDamage(amount: number, affinity: HitAffinity): number {
  if (typeof affinity === 'object') {
    const totalWeight = affinity.portions.reduce((sum, part) => sum + part.weight, 0);
    let weight = 0;
    let allocated = 0;
    return affinity.portions.reduce((sum, part) => {
      weight += part.weight;
      const cumulative = Math.round(amount * weight / totalWeight);
      const share = cumulative - allocated;
      allocated = cumulative;
      return sum + adjustedDamage(share, part.affinity);
    }, 0);
  }
  if (affinity === 'immune') return 0;
  if (affinity === 'resistant') return Math.floor(amount / 2);
  if (affinity === 'vulnerable') return amount * 2;
  return amount;
}
