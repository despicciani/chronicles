import {searchText} from './searchText';

type Entry={title:string;hint:string;bookmark?:string};
const aliases:Record<string,string>={
  'gm-shield':'pedir teste solicitar rolagem enviar pista entregar pistas segredo',
  soundboard:'musica audio tocar sons trilha sonora ambiente volume',
  bestiary:'monstros inimigos boss batalha',
  compendium:'skills habilidades classes equipamento armas feiticos condicoes',
  quests:'missao quest objetivos tarefas',
  travel:'teleporte teletransportar mudar trocar levar grupo outro mapa',
  deployment:'inimigos invocar spawn adicionar monstro encontro',
  delivery:'dar passar enviar dinheiro moedas equipamento',
  vault:'depositar retirar guardar cofre compartilhado',
  gallery:'cutscene animacao golpe ataque repetir',
  clock:'contador tempo contagem',
  sheet:'personagem atributos inventario equipamentos',
  reset:'resetar recuperar janela perdida fora tela reposicionar',
  director:'cinematica imagem votacao narrar cena',
  chronicle:'historico combate dano cura registro',
  evidence:'anotacoes pessoais pistas recebidas',
};
const words=(text:string)=>text.split(/[^a-z0-9]+/).filter(Boolean);

// One insertion, omission, substitution or swap. Keep short names and dice exact.
function near(a:string,b:string){
  if(a.length<5||b.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;
  while(i<a.length && a[i]===b[i])i++;
  if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}

export function tableSearch<T extends Entry>(entries:T[],query:string,pins:string[]){
  const term=searchText(query);
  const terms=words(term).filter(w=>!['de','da','do','dos','das','e'].includes(w));
  const priority=new Map(pins.map((id,i)=>[id,i]));
  const ranked:{entry:T;score:number;order:number}[]=[];
  for(const entry of entries){
    const order=priority.get(entry.bookmark||'')??Infinity;
    let score=0;
    if(term){
      const title=searchText(entry.title);
      if(title===term)score=0;
      else if(title.startsWith(term))score=1;
      else if(title.includes(term))score=2;
      else {
        const hint=searchText(entry.hint+' '+(entry.bookmark?.includes('/')?entry.bookmark.split('/')[0]:''));
        const extra=aliases[entry.bookmark||'']||'';
        const keys=words(title+' '+extra);
        if(!terms.length&&!hint.includes(term))continue;
        score=3;
        for(const word of terms){
          if(title.includes(word))continue;
          if(hint.includes(word)||extra.includes(word))score+=2;
          else if(entry.bookmark&&keys.some(key=>near(word,key)))score+=6;
          else {score=Infinity;break;}
        }
        if(score===Infinity)continue;
      }
    }
    ranked.push({entry,score,order});
  }
  return ranked.sort((a,b)=>a.score-b.score||(a.order===b.order?0:a.order-b.order)).map(r=>r.entry);
}

export function readBookmarks(key:string):string[]{
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(saved))return [...new Set(saved.filter((item):item is string=>typeof item==='string'))];
  }catch{/* Private browsing can disable local storage. */}
  return [];
}
