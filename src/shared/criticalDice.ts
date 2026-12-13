export function criticalMultiplier(value?:number){
  return Math.max(2,Math.min(4,Math.floor(value||2)));
}

// Expand only signed dice terms accepted by evaluateFormula, leaving modifiers intact.
export function criticalFormula(formula:string,value?:number){
  return formula.replace(/(^|[+-])(\s*)(\d*)\s*d\s*(\d+)(?=\s*(?:[+-]|$))/gi,
    (_,sign,space,count,sides)=>sign+space+Number(count||1)*criticalMultiplier(value)+'d'+sides);
}

export function criticalThreshold(value?:number){
  return Math.max(15,Math.min(20,Math.floor(value||20)));
}

export function criticalFaces(value?:number){
  const threshold=criticalThreshold(value);
  return threshold===20?'20':threshold+'–20';
}

// Count successful outcomes out of 400 pairs. Automatic criticals depend on a hit.
export function criticalOdds(value?:number){
  const faces=21-criticalThreshold(value);
  return {normal:faces*5,advantage:(400-(20-faces)**2)/4,disadvantage:faces**2/4};
}

export function hasCriticalDie(formula?:string){
  return /(?:^|\+)1?d20(?:[+-]|$)/i.test((formula||'').replace(/\s+/g,''));
}
