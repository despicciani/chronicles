import type {consumablePreview} from '../shared/consumables';
import './flask.css';

type Kind=ReturnType<typeof consumablePreview>['kind'];
export const tinctures={hp:'#f58479',mp:'#85caff',harm:'#c4a1ed',other:'#e4be70'};
export function Flask({kind}:{kind:Kind}){
  return <svg className="flask" viewBox="0 0 32 36" aria-hidden="true" style={{color:tinctures[kind]}}>
    <path fill="#895939" stroke="#e4ba82" d="M12 2h8v6h-8z"/>
    <path d="M11 6h10v3h-1v5c2 2 9 4 9 11l-4 7-4 2H11l-4-2-4-7c0-7 7-9 9-11V9h-1z" fill="#21202b" stroke="#eacb9c" strokeWidth="1.5"/>
    <path d="M11 10h10" stroke="#a08664"/>
    <path d="M6 22q5-3 10-1t10 0l1 4-4 6-3 1h-8l-3-1-4-6z" fill="currentColor" opacity=".85"/>
    <path d="M7 21q5-2 9 0t9 0" fill="none" stroke="#ffeac0"/>
    <path d="M9 19l4-3" stroke="white" opacity=".65" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="18" cy="18" r="1.5" fill="currentColor"/>
    <path fill="#231827" d={kind==='hp'?'M14 23h4v2h3v3h-3v3h-4v-3h-3v-3h3z':
      kind==='mp'?'M16 22q9 8 0 9-9-1 0-9':kind==='harm'?'M11 24l2-1 3 2 3-2 2 1-3 3 3 2-2 2-3-2-3 2-2-2 3-2z':'m16 22 4 5-4 4-4-4z'}/>
  </svg>;
}
