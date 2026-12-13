// Resolve the configured reach before looking at a legacy action name.
// Distances determine whether an attack is legal, not whether a close shot is melee.
export function attackRange(range?:string,actionTitle?:string){
  const text=(range||'').trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const contact=/\b(?:corpo[\s-]*a[\s-]*corpo|toque|adjacente|melee|pessoal|self)\b/.test(text);
  const shot=/\b(?:distancia|ranged|arremesso|disparo|tiro)\b/.test(text);
  const mixed=contact&&shot;
  const lengths=Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:m\b|metros?\b)/g),m=>Number(m[1].replace(',','.')))
    .filter(n=>Number.isFinite(n)&&n>0);
  const bare=text.match(/^(?:(?:ranged|distancia)\s*[:(]?\s*)?(\d+(?:[.,]\d+)?)\)?$/);
  const number=bare?Number(bare[1].replace(',','.')):0;
  const meters=(mixed&&lengths.length?Math.max(...lengths):lengths[0])||(number>0&&Number.isFinite(number)?number:0);
  if(shot)return {meters:meters||18,mode:mixed?'mixed':'ranged'} as const;
  if(contact)return {meters:meters||1.5,mode:'melee'} as const;
  if(meters)return {meters,mode:meters>3.05?'ranged':'melee'} as const;
  if(/alcance|reach|haste/.test(text))return {meters:3,mode:'melee'} as const;

  const name=actionTitle||'';
  if(/arco|besta|disparo|flecha|azagaia|sopro|raio|fogo|m[ií]sseis|rajada|arremess|dardo|varinha|\btiro\b|virote|ranged/i.test(name)){
    const blade=/espada|machado|adaga|ma[çc]a|martelo|lan[çc]a|alabarda|garra|mordida|soco|cajado/i.test(name)
      && !/arco|besta|disparo|tiro|arremess|flecha|virote|raio|bola|m[ií]ssil|ranged/i.test(name);
    return {meters:blade?1.5:18,mode:blade?'melee':'ranged'} as const;
  }
  if(/curar|b[eê]n[cç][aã]o|palavra|sagrada|grito|segundo/i.test(name))return {meters:9,mode:'ranged'} as const;
  return {meters:1.5,mode:'melee'} as const;
}

export function rangedAttack(range?:string,title?:string,squares=1,opportunity=false){
  if(opportunity)return false;
  const {mode}=attackRange(range,title);
  return mode==='mixed'?squares>1:mode==='ranged';
}

export function canStrikeInMelee(range?:string,title?:string){
  const {meters,mode}=attackRange(range,title);
  return mode==='mixed'||(mode==='melee'&&meters<=3.1);
}

export function linkedRange(attack:import('./types').MonsterAttack,defs:import('./types').CampaignState['compendium']){
  if(attack.sourceAbilityId)return defs.abilities.find(a=>a.id===attack.sourceAbilityId)?.range;
  if(attack.sourceItemId)return defs.items.find(i=>i.id===attack.sourceItemId)?.range;
}
