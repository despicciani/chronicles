import type {AbilityDef,MapProjectileVfx,PixelStrikeCue} from './types';
import {duelProjectile} from './weaponRules';
import {attackRange} from './attackRange';
import {detectProjectileKind,resolveMapAttackVfx} from '../utils/projectileKind';

type Effect=Pick<MapProjectileVfx,'kind'|'shot'|'melee'|'impactKind'>;

export function abilityPreview(a:AbilityDef,far:boolean){
  const {mode}=attackRange(a.range,a.name);
  const choice={actionTitle:a.name,damageType:a.damageType,applyConditionId:a.applyConditionId,
    range:a.range,vfxKind:a.vfxKind,rangedStrike:mode==='mixed'?far:mode==='ranged'};
  const selected=a.vfxKind||detectProjectileKind({...choice,title:a.name});
  const healing=a.damageType?.toLowerCase()==='cura';
  const singleSave=a.saveSkillId&&!a.attackFormula&&!healing;
  const direct=!!a.aoeShape||healing||!a.attackFormula&&!a.damageFormula&&!singleSave;
  const effect:Effect=direct?{kind:selected}:singleSave?resolveMapAttackVfx(choice):
    duelProjectile({...choice,cost:{spell:a.category==='Magia'||a.costMp>0,offensive:true,
      effectsToClear:[],trackedEntry:null,clearOverride:false}},[]);
  const cue:PixelStrikeCue={id:'ability-trial',damage:0,max:0,ranged:effect.kind!=='slash',
    shot:effect.kind==='arrow'?effect.shot??'bow':undefined,melee:effect.melee,kind:effect.impactKind??effect.kind};
  return {cue,selected,effect,mode,canMiss:!!a.attackFormula&&!direct};
}
