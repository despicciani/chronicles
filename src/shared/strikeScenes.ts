import type {PixelStrikeCue} from './types';

export const meleeScenes=[
  ['axe','Machado',{kind:'slash',ranged:false,melee:'axe'}],
  ['hammer','Martelo',{kind:'slash',ranged:false,melee:'hammer'}],
  ['thrust','Lança em estocada',{kind:'slash',ranged:false,melee:'thrust'}],
  ['dagger','Adaga em avanço',{kind:'slash',ranged:false,melee:'dagger'}],
  ['staff','Cajado',{kind:'slash',ranged:false,melee:'staff'}],
  ['fist','Punho',{kind:'slash',ranged:false,melee:'fist'}],
] as const;
export type MeleeStyle=typeof meleeScenes[number][0];
type Style=Pick<PixelStrikeCue,'kind'|'ranged'|'shot'|'melee'>;
export const spellScenes=[
  ['arcane','Projétil arcano',{kind:'arcane',ranged:true}],
  ['fireball','Chamas',{kind:'fireball',ranged:true}],
  ['frost','Gelo',{kind:'frost',ranged:true}],
  ['lightning','Raio',{kind:'lightning',ranged:true}],
  ['thunder','Trovão',{kind:'thunder',ranged:true}],
  ['poison','Veneno',{kind:'poison',ranged:true}],
  ['necrotic','Necromancia',{kind:'necrotic',ranged:true}],
  ['radiant','Luz radiante',{kind:'radiant',ranged:true}],
  ['curse','Maldição',{kind:'curse',ranged:true}],
  ['blood','Sangue',{kind:'blood',ranged:true}],
] as const;
export const strikeScenes=[
  ['Espada',[
    ['blade','Investida',{kind:'slash',ranged:false}],
    ['flameblade','Lâmina de fogo',{kind:'fireball',ranged:false}],
    ['iceblade','Lâmina de gelo',{kind:'frost',ranged:false}],
    ['stormblade','Lâmina de raio',{kind:'lightning',ranged:false}],
  ]],
  ['Corpo a corpo',meleeScenes],
  ['À distância',[
    ['bow','Arco',{kind:'arrow',ranged:true,shot:'bow'}],
    ['bolt','Besta',{kind:'arrow',ranged:true,shot:'bolt'}],
    ['shot','Tiro',{kind:'arrow',ranged:true,shot:'shot'}],
    ['throw','Adaga',{kind:'arrow',ranged:true,shot:'throw'}],
    ['spear','Lança',{kind:'arrow',ranged:true,shot:'spear'}],
  ]],
  ['Magia',spellScenes],
] as const satisfies readonly (readonly [string,readonly (readonly [string,string,Style])[]])[];

export const strikeElements=[['fireball','Fogo'],['frost','Gelo'],['lightning','Raio']] as const;
type Element=typeof strikeElements[number][0];
export type StrikeScene=typeof strikeScenes[number][1][number][0] | 'off' | `${MeleeStyle}-${Element}`;
export function sceneStyle(id?:StrikeScene):Style|undefined {
  for(const [,group] of strikeScenes)for(const [key,,style] of group)if(id===key)return style;
  if(typeof id!=='string'||!id.includes('-'))return;
  for(const [key,,style] of meleeScenes)for(const [kind] of strikeElements){
    if(id===key+'-'+kind)return {...style,kind};
  }
}
