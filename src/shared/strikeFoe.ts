import type {MonsterDef,TacticalMap} from './types';

export const foeLabels={
  wraith:'Guardião',skeleton:'Esqueleto',goblin:'Goblin',orc:'Orc',brute:'Ogro',
  cultist:'Cultista',wolf:'Lobo',slime:'Gosma',dragon:'Dragão'
} as const;
export type StrikeFoe=keyof typeof foeLabels;

export function foeAppearance(name:string,choice?:StrikeFoe):StrikeFoe {
  if(choice && Object.hasOwn(foeLabels,choice))return choice;
  const n=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/\b(dragao|dragoes|dragon|wyvern)\b/.test(n))return 'dragon';
  if(/\b(esqueleto|ossada|esqueletico|skeleton)\b/.test(n))return 'skeleton';
  if(/\b(goblin|kobold|duende)\b/.test(n))return 'goblin';
  if(/\b(orc|orco|hobgoblin)\b/.test(n))return 'orc';
  if(/\b(ogro|ogre|troll|gigante|ciclope)\b/.test(n))return 'brute';
  if(/\b(necromante|cultista|feiticeiro|brux[ao]|mago|acolito)\b/.test(n))return 'cultist';
  if(/\b(lob[oa]|cao|wolf|huargo|mastim)\b/.test(n))return 'wolf';
  if(/\b(gosma|slime|limo|cubo gelatinoso|geleia)\b/.test(n))return 'slime';
  return 'wraith';
}

// A common film must be safe even for a spectator without a hero's special vision.
// Only the preset travels with the film. Never infer a disguise from the private bestiary name.
export function visibleForScene(map:TacticalMap,token:TacticalMap['tokens'][number]){
  if(map.darknessEnabled||token.isHidden||
     token.hideNameFromPlayers||token.stealthTotal!=null||token.visibleToCharacterIds?.length||
     token.activeConditionIds?.includes('cond-invisivel'))return false;
  return !map.fogEnabled||!!map.revealedCells?.includes(Math.floor(token.x)+','+Math.floor(token.y));
}

export function sharedFoe(map:TacticalMap|undefined,id:string|undefined,monsters:MonsterDef[]=[]):StrikeFoe{
  const token=map?.tokens.find(t=>t.id===id);
  if(!map||!token||token.type!=='monster'||!visibleForScene(map,token))return 'wraith';
  const monster=monsters.find(m=>m.id===token.referenceId);
  if(monster?.hideNameFromPlayers)return 'wraith';
  return foeAppearance(token.name,monster?.strikeFoe);
}
