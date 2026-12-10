import { useState } from 'react';
import type { ClassDef, Compendium, ItemDef } from '../../shared/types';
import { classTraining, families, weaponClass, weaponGroups, weaponProperties } from '../../shared/weaponRules';

type FamilyProps = { compendium: Compendium; disabled: boolean; addFamily: (name: string) => void };
function NewFamily({ compendium, addFamily, disabled }: FamilyProps) {
  const [name, setName] = useState('');
  if (disabled) return null;
  const trimmed = name.trim();
  return <div className="flex gap-2 items-end">
    <label>Nova família<input className="rpg-input w-full" maxLength={50} value={name} onChange={e => setName(e.target.value)} /></label>
    <button type="button" className="rpg-card px-2 py-1" disabled={!trimmed || families(compendium).some(f => f.localeCompare(trimmed,'pt',{sensitivity:'base'}) === 0)}
      onClick={() => { addFamily(trimmed); setName(''); }}>Criar família</button>
  </div>;
}
function Choices({title, options, selected, change, disabled}: {title: string; options: string[]; selected: string[]; change: (next: string[]) => void; disabled: boolean}) {
  return <fieldset disabled={disabled}><legend>{title}</legend><div className="flex flex-wrap gap-x-3 gap-y-1">
    {options.map(label => <label key={label} className="inline-flex items-center gap-1"><input type="checkbox" checked={selected.includes(label)}
      onChange={e => change(e.target.checked ? [...selected,label] : selected.filter(x=>x!==label))}/>{label}</label>)}
  </div></fieldset>;
}
export function ClassWeaponFields(props: FamilyProps & {cls: ClassDef; change: (next: string[]) => void}) {
  const selected = classTraining(props.cls) ?? [];
  const groups: [string,string,string[]][] = [['Grupos','grupo',weaponGroups],['Famílias','família',families(props.compendium)],['Propriedades','propriedade',weaponProperties], ['Armas específicas','arma',[...new Set([...selected.filter(s => s.startsWith('arma:')).map(s => s.slice(5)), ...props.compendium.items.filter(i => i.type === 'Arma').map(i => i.id === 'dnd-item-rapieira' ? 'Rapieira' : i.name)])]]];
  return <div className="rpg-card p-3 space-y-2"><strong>Treinamento com armas</strong>
    {groups.map(([label,key,options]) => <Choices key={key} title={label} options={options} disabled={props.disabled}
      selected={options.filter(x=>selected.includes(key+':'+x))}
      change={next=>props.change([...selected.filter(s=>!s.startsWith(key+':')), ...next.map(x=>key+':'+x)])}/>)}
    {!classTraining(props.cls) && !props.disabled && <button type="button" className="rpg-card px-2" onClick={()=>props.change([])}>Definir classe sem treinamento</button>}
    <NewFamily {...props}/>
  </div>;
}
export function ItemWeaponFields(props: FamilyProps & {item: ItemDef; change: (next: NonNullable<ItemDef['weapon']>) => void}) {
  const w = weaponClass(props.item) ?? {group:'',family:'',properties:[]};
  return <div className="rpg-card p-3 space-y-2"><strong>{w.family && w.group ? 'Classificação da arma' : 'Classificação pendente'}</strong>
    <div className="grid grid-cols-2 gap-2">{(['group','family'] as const).map(key=><label key={key}>{key==='group'?'Grupo':'Família'}
      <select className="rpg-input w-full" disabled={props.disabled} value={w[key]} onChange={e=>props.change({...w,[key]:e.target.value})}>
        <option value="">Selecionar</option>{(key==='group'?weaponGroups:families(props.compendium)).map(x=><option key={x}>{x}</option>)}
      </select></label>)}</div>
    <Choices title="Propriedades" options={weaponProperties} selected={w.properties} disabled={props.disabled} change={properties=>props.change({...w,properties})}/>
    <NewFamily {...props}/>
  </div>;
}
