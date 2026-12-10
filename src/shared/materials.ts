/** Optional finishes shared by dice and token frames. Existing campaign IDs stay stable. */
export const MATERIALS = [
  { id: 'obsidian', name: 'Obsidiana', edge: '#c1b5cd', light: '#56495f', mid: '#24222c', dark: '#0c0c12' },
  { id: 'ivory', name: 'Marfim Antigo', edge: '#fff2cf', light: '#e5d3ac', mid: '#a48d67', dark: '#534435' },
  { id: 'copper', name: 'Cobre Batido', edge: '#ffd8bd', light: '#bc7962', mid: '#955643', dark: '#44261e' },
  { id: 'turquoise', name: 'Turquesa', edge: '#bbf6e8', light: '#4aaea3', mid: '#247879', dark: '#123c48' },
  { id: 'lapis', name: 'Lápis-lazúli', edge: '#cbd8ff', light: '#526ba8', mid: '#334887', dark: '#171d47' },
  { id: 'rose', name: 'Quartzo Rosa', edge: '#ffe3ec', light: '#d598ac', mid: '#ad738c', dark: '#573348' },
  { id: 'moss', name: 'Ágata Musgo', edge: '#e1e5ae', light: '#889954', mid: '#59663a', dark: '#303821' },
  { id: 'moon', name: 'Pedra da Lua', edge: '#ecf5ff', light: '#9caeca', mid: '#777998', dark: '#393953' },
] as const;

export type MaterialId = typeof MATERIALS[number]['id'];
