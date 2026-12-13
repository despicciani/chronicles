export function criticalMultiplier(value?:number){
  return Math.max(2,Math.min(4,Math.floor(value||2)));
}

// Expand only signed dice terms accepted by evaluateFormula, leaving modifiers intact.
export function criticalFormula(formula:string,value?:number){
  return formula.replace(/(^|[+-])(\s*)(\d*)\s*d\s*(\d+)(?=\s*(?:[+-]|$))/gi,
    (_,sign,space,count,sides)=>sign+space+Number(count||1)*criticalMultiplier(value)+'d'+sides);
}
