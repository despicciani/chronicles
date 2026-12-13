import type {RollAdvantageMode} from './rulesEngine';

type Die={faces:number;primary:boolean};
export type Forecast={min:number;max:number;mean:number;hasMode:boolean;chance?:number;count:number;distribution?:Float64Array};

// Only numeric expressions resolved from the roller's own sheet. Never consult a target's CA.
export function forecast(raw:string,mode:RollAdvantageMode,dc?:number,includeDistribution=false):Forecast|undefined{
  if(!raw||raw.length>512)return;
  const formula=raw.toLowerCase().replace(/\s/g,'').replace(/\+-|-\+/g,'-').replace(/--|\+\+/g,'+');
  if(!/^[+-]?(?:\d*d[1-9]\d*|\d+)(?:[+-](?:\d*d[1-9]\d*|\d+))*$/.test(formula))return;
  const dice:Die[]=[];
  let hasMode=false,min=0,max=0,mean=0;
  for(const token of formula.match(/[+-]?[^+-]+/g)||[]){
    const sign=token.startsWith('-')?-1:1;
    const term=token.replace(/^[+-]/,'');
    if(!term.includes('d')){
      const n=Number(token);
      if(Math.abs(n)>1e9)return;
      min+=n;max+=n;mean+=n;
      continue;
    }
    const [amount,sides]=term.split('d');
    const faces=Number(sides),count=Number(amount||1);
    if(faces>10000||count<1||dice.length+count>100)return;
    const primary:boolean=!hasMode&&/^1?d20$/.test(term)&&sign>0;
    hasMode ||= primary;
    min+=count*(sign>0?1:-faces);
    max+=count*(sign>0?faces:-1);
    mean+=sign*count*(faces+1)/2;
    if(primary&&mode!=='normal')mean+=(mode==='advantage'?1:-1)*(faces*faces-1)/(6*faces);
    for(let i=0;i<count;i++)dice.push({faces,primary});
  }
  const result:Forecast={min,max,mean,hasMode,count:dice.length};
  if(!includeDistribution&&(dc===undefined||!Number.isFinite(dc)))return result;
  if(!includeDistribution&&dc!==undefined&&(dc<=min||dc>max))return {...result,chance:dc<=min?1:0};
  if((max-min)*dice.length>1_000_000)return result;
  // The distribution starts at the minimum. A negative uniform die has the same offsets.
  let dist:Float64Array=new Float64Array([1]);
  for(const {faces,primary} of dice){
    const next=new Float64Array(dist.length+faces-1);
    if(primary&&mode!=='normal'){
      for(let i=0;i<dist.length;i++)for(let j=0;j<faces;j++){
        const rank=mode==='advantage'?j:faces-j-1;
        next[i+j]+=dist[i]*(2*rank+1)/(faces*faces);
      }
    }else{
      let window=0;
      for(let i=0;i<next.length;i++){
        if(i<dist.length)window+=dist[i];
        if(i>=faces)window-=dist[i-faces];
        next[i]=Math.max(0,window/faces);
      }
    }
    dist=next;
  }
  if(includeDistribution)result.distribution=dist;
  if(dc===undefined||!Number.isFinite(dc))return result;
  if(dc<=min||dc>max)return {...result,chance:dc<=min?1:0};
  let chance=0;
  for(let i=Math.ceil(dc-min);i<dist.length;i++)chance+=dist[i];
  return {...result,chance:Math.min(1,Math.max(0,chance))};
}

export function oddsText(chance:number){
  if(chance>0&&chance<.001)return '< 0,1%';
  if(chance<1&&chance>.999)return '> 99,9%';
  return (100*chance).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
}
