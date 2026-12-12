import type {PixelStrikeCue} from './types';

type Style=Pick<PixelStrikeCue,'kind'|'ranged'|'shot'>;
export const strikeScenes=[
  ['Corpo a corpo',[
    ['blade','Investida',{kind:'slash',ranged:false}],
    ['flameblade','Lâmina de fogo',{kind:'fireball',ranged:false}],
    ['iceblade','Lâmina de gelo',{kind:'frost',ranged:false}],
    ['stormblade','Lâmina de raio',{kind:'lightning',ranged:false}],
  ]],
  ['À distância',[
    ['bow','Arco',{kind:'arrow',ranged:true,shot:'bow'}],
    ['bolt','Besta',{kind:'arrow',ranged:true,shot:'bolt'}],
    ['shot','Tiro',{kind:'arrow',ranged:true,shot:'shot'}],
    ['throw','Adaga',{kind:'arrow',ranged:true,shot:'throw'}],
    ['spear','Lança',{kind:'arrow',ranged:true,shot:'spear'}],
  ]],
  ['Magia',[
    ['arcane','Projétil arcano',{kind:'arcane',ranged:true}],
    ['fireball','Chamas',{kind:'fireball',ranged:true}],
    ['frost','Gelo',{kind:'frost',ranged:true}],
    ['lightning','Raio',{kind:'lightning',ranged:true}],
  ]],
] as const satisfies readonly (readonly [string,readonly (readonly [string,string,Style])[]])[];

export type StrikeScene=typeof strikeScenes[number][1][number][0] | 'off';
export function sceneStyle(id?:StrikeScene):Style|undefined {
  for(const [,group] of strikeScenes)for(const [key,,style] of group)if(id===key)return style;
}
