import type {HitAffinity} from './damageAffinity';

export interface Impact {
  tokenId:string;
  amount:number;
  isHeal:boolean;
  absorbed?:number;
  note?:string;
  conditionName?:string;
  state?:'immune'|'full'|'dead'|'absorbed'|'recovered'|'down'|'hidden'|'resisted'|'empty';
  afterDuel?:boolean;
}

export function impactOf(tokenId:string,before:number,after:number,isHeal:boolean,
    absorbed:number,affinity:HitAffinity,note?:string):Impact {
  const amount=Math.max(0,isHeal?after-before:before-after);
  const immune=affinity==='immune'||(typeof affinity==='object'&&affinity.portions.length>0&&affinity.portions.every(p=>p.affinity==='immune'));
  const state:Impact['state']=isHeal
    ?amount===0?'full':before===0?'recovered':undefined
    :immune?'immune':amount===0&&absorbed?'absorbed':before>0&&after===0?'down':
      amount===0?(before>0&&affinity!=='normal'?'resisted':'empty'):undefined;
  return {tokenId,amount,isHeal,absorbed,note:immune?undefined:note,state};
}

export function hideImpactNumbers(impact:Impact):Impact {
  return {tokenId:impact.tokenId,isHeal:impact.isHeal,amount:0,state:'hidden',afterDuel:impact.afterDuel};
}

export function impactLabel(v:Impact){
  switch(v.state){
    case 'dead': return 'Requer ressurreição';
    case 'immune': return 'Imune';
    case 'resisted': return 'Resistiu';
    case 'full': return 'PV cheios';
    case 'absorbed': return 'Absorvido';
    case 'hidden': return v.isHeal?'Cura':'Impacto';
    case 'empty': return 'Sem perda de PV';
    default: return (v.isHeal?'+':'−')+v.amount+' PV';
  }
}
