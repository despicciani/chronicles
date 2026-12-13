import type {Character,ItemDef} from '../shared/types';

type Post={item:ItemDef;entryId:string;quantity:number};
type Selection={heroId:string;itemId:string};

export function ownedLetters(hero:Character,items:ItemDef[]){
  const result=new Map<string,Post>();
  const book=new Map(items.filter(i=>i.type==='Carta').map(i=>[i.id,i]));
  for(const entry of hero.inventory){
    const item=book.get(entry.itemId);
    if(!item||entry.quantity<=0)continue;
    const existing=result.get(item.id);
    if(existing)existing.quantity+=entry.quantity;
    else result.set(item.id,{item,entryId:entry.id,quantity:entry.quantity});
  }
  return result;
}

export function openPost(heroId:string,itemId:string){
  window.dispatchEvent(new CustomEvent('vigilia:letter-open',{detail:{heroId,itemId}}));
}

export function markLetterRead(heroId:string,itemId:string){
  window.dispatchEvent(new CustomEvent('vigilia:letter-read',{detail:{heroId,itemId}}));
}

export function watchLetters(handle:(letter:Selection,open:boolean)=>void){
  const listener=(e:Event)=>handle((e as CustomEvent<Selection>).detail,e.type==='vigilia:letter-open');
  window.addEventListener('vigilia:letter-open',listener);
  window.addEventListener('vigilia:letter-read',listener);
  return ()=>{
    window.removeEventListener('vigilia:letter-open',listener);
    window.removeEventListener('vigilia:letter-read',listener);
  };
}
