// Older campaigns may keep a custom damage type after the GM removes it from the catalogue.
export function DamageTypeOptions({types,current}:{types:string[];current?:string}){
  return <>
    {current && !types.includes(current) && <option value={current}>{current} (salvo)</option>}
    {types.map(type=><option key={type} value={type}>{type}</option>)}
  </>;
}
