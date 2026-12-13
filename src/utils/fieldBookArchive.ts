import type {HandoutPayload} from '../shared/types';

export type Evidence={place?:string;clue:HandoutPayload;note:string;quest?:string;saved:number};
export type PersonalBook={evidence:Evidence[];tracking?:string};
export type BookOwner={campaign:string;hero:string|null;role:string};
export const fileLimit=12*1024*1024;
const format='chronicles.fieldbook.1';

export function encodeBook(owner:BookOwner,book:PersonalBook) {
  return JSON.stringify({format,owner,book});
}

function valid(ok:unknown):asserts ok {
  if(!ok)throw Error('Arquivo de pistas inválido ou incompleto.');
}
function object(x:unknown):asserts x is Record<string,unknown>{
  valid(x&&typeof x==='object'&&!Array.isArray(x));
}
function optional(x:unknown){
  if(x===undefined)return;
  valid(typeof x==='string');
  return x;
}
function imageLink(value:string|undefined){
  if(!value)return;
  // Do not contact arbitrary hosts or open local paths from imported files.
  if(/^\/uploads\/[\w.-]+\.(png|webp|gif|jpe?g|avif|bmp)$/i.test(value)||
     /^data:image\/(png|webp|gif|jpe?g|avif|bmp);base64,[a-z0-9+/=]+$/i.test(value))return value;
}

export function decodeBook(text:string,owner:BookOwner){
  let data:unknown;
  try{data=JSON.parse(text);}catch{throw Error('Não consegui ler o arquivo. Escolha uma cópia JSON de Minhas pistas.');}
  object(data);valid(data.format===format);object(data.owner);
  if(data.owner.campaign!==owner.campaign)throw Error('Esta cópia pertence a outra campanha.');
  if(data.owner.role!==owner.role||data.owner.hero!==owner.hero)throw Error('Abra a cópia com o mesmo personagem e papel na mesa.');
  const book=data.book;
  object(book);valid(Array.isArray(book.evidence));
  const ids=new Set<string>();
  let omitted=0;
  const evidence=book.evidence.map((row:unknown):Evidence=>{
    object(row);
    const c=row.clue;
    object(c);
    valid(typeof c.id==='string'&&c.id.length&&!ids.has(c.id));
    ids.add(c.id);
    valid(typeof row.note==='string'&&typeof row.saved==='number'&&Number.isFinite(new Date(row.saved).getTime()));
    valid(typeof c.title==='string'&&typeof c.sentAt==='string');
    valid(c.presentation===undefined||c.presentation==='letter'||c.presentation==='engraving');
    const recipients=c.recipientCharacterIds;
    valid(recipients===undefined||(Array.isArray(recipients)&&recipients.every(x=>typeof x==='string')));
    const imageUrl=imageLink(optional(c.imageUrl));
    if(c.imageUrl&&!imageUrl)omitted++;
    return {note:row.note,saved:row.saved,quest:optional(row.quest),place:optional(row.place),
      clue:{id:c.id,title:c.title,text:optional(c.text),sentAt:c.sentAt,imageUrl,presentation:c.presentation,
        recipientCharacterIds:recipients,targetPlayerName:optional(c.targetPlayerName)}};
  });
  return {evidence,tracking:optional(book.tracking),omitted};
}

export function compareBook(current:PersonalBook,incoming:PersonalBook){
  const known=new Map(current.evidence.map(row=>[row.clue.id,row]));
  const fresh=incoming.evidence.filter(row=>!known.has(row.clue.id));
  const extra=incoming.evidence.filter(row=>{
    const existing=known.get(row.clue.id);
    return existing&&row.note.trim()&&!(('\n\n'+existing.note+'\n\n').includes('\n\n'+row.note+'\n\n'));
  });
  return {fresh,extra};
}

export function restoreBook(current:PersonalBook,incoming:PersonalBook,append:boolean){
  const {fresh,extra}=compareBook(current,incoming);
  const notes=new Map(append?extra.map(row=>[row.clue.id,row.note]):[]);
  const existing=current.evidence.map(row=>{
    const note=notes.get(row.clue.id);
    return note?{...row,note:[row.note,note].filter(Boolean).join('\n\n')}:row;
  });
  return {...current,tracking:current.tracking||incoming.tracking,evidence:[...fresh,...existing]};
}
