import {PanelsTopLeft,ArrowLeft,ArrowUpRight,BookOpen,Clock,Coins,Crosshair,Dices,Droplet,Flame,Focus,Hourglass,Package,Shield,ShieldCheck,Star,Swords,Weight,X,type LucideIcon} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {computeCharacterStats,getConditionExtraEconomy,formatSigned,formatFormulaForDisplay,resolveFormulaVariablesToRaw} from '../shared/rulesEngine';
import {damageBounds} from '../shared/weaponRules';
import {planCost} from '../shared/turnPlan';
import type {AbilityDef,CampaignState,Character,ConditionDef,ItemDef,SkillDef} from '../shared/types';
import {AbilityIcon} from './AbilityIcon';
import './rule-reference.css';

export type Rule=(AbilityDef & {personal?:boolean})|ConditionDef|ItemDef|SkillDef;

// Use the same visibility defaults as the compendium, including older unmarked entries.
export function ruleIndex(book:CampaignState['compendium'],gm:boolean,hero?:Character|null){
  const entries=new Map<string,Rule>();
  for(const [kind,group] of [['Condição',book.conditions],['Habilidade',book.abilities],['Item',book.items],['Perícia',book.skills]] as const){
    for(const entry of group){
      if(gm||kind==='Perícia'||('publicToPlayers' in entry&&entry.publicToPlayers))
        entries.set(kind+'/'+entry.id,entry);
    }
  }
  if(hero&&!gm)for(const ab of hero.customAbilities||[]){
    entries.set('Pessoal/'+hero.id+'/'+ab.id,{...ab,category:'Habilidade de Classe',duration:'',personal:true});
  }
  return entries;
}

const actions={Padrão:'Ação',Bônus:'Ação bônus',Reação:'Reação',Movimento:'Movimento',Livre:'Livre',Passiva:'Passiva'};
const shapes={sphere:'Esfera',line:'Linha',cone:'Cone',cube:'Cubo'};
const surfaces={fire:'Fogo',ice:'Gelo',water:'Água',acid:'Ácido'};
export function ruleKind(entry:Rule){
  if('actionType' in entry)return entry.personal?'Habilidade pessoal':entry.category;
  if('weight' in entry)return entry.type;
  if('defaultAttributeId' in entry)return entry.isSavingThrow?'Salvaguarda':'Perícia';
  return 'Condição';
}

export function RuleMark({entry,size=16}:{entry:Rule;size?:number}){
  const {resolveAssetUrl}=useCampaignFields('resolveAssetUrl');
  if('actionType' in entry)return <AbilityIcon ability={entry} size={size} resolveAssetUrl={resolveAssetUrl}/>;
  const Icon='weight' in entry?Package:'defaultAttributeId' in entry?ShieldCheck:Focus;
  return <Icon size={size}/>;
}

type Props={id:string;rules:Map<string,Rule>;back:()=>void;close:()=>void;visit:(link:string)=>void;
  pinned:boolean;toggle:()=>void;depth:number;detach?:()=>void;floating?:boolean};

export function RuleReference({id,rules,back,close,visit,pinned,toggle,depth,detach,floating}:Props){
  const {campaign,role,myCharacter}=useCampaignFields('campaign','role','myCharacter');
  const entry=rules.get(id);
  if(!entry)return <article><p>Esta referência não está mais disponível na mesa.</p><button onClick={back}>Voltar</button></article>;
  const book=campaign.compendium;
  const hero=role==='player'?myCharacter:undefined;
  const stats=hero&&computeCharacterStats(hero,campaign);
  const facts:{Icon:LucideIcon;label:string;value:string;note?:string}[]=[];
  const links=new Set<string>();
  const add=(Icon:LucideIcon,label:string,value?:string,note?:string)=>{
    if(value)facts.push({Icon,label,value,note});
  };
  const skillName=(key:string)=>book.skills.find(s=>s.id===key)?.name||'Salvaguarda';
  const bounds=(formula:string)=>damageBounds(resolveFormulaVariablesToRaw(formula,stats,hero||undefined));
  if('actionType' in entry){
    add(Hourglass,'Uso',actions[entry.actionType]);
    const costId=entry.costResourceId||'mp';
    const unit=costId==='mp'?campaign.settings.resourceShort||'PM':costId==='hp'?'PV':book.customResources?.find(r=>r.id===costId)?.shortName;
    const cost=hero&&entry.costMp>0?planCost(hero,campaign,costId,entry.costMp):undefined;
    add(Droplet,'Custo',entry.costMp?entry.costMp+' '+(unit||'· recurso indisponível'):'Sem custo',
      cost?.warning||(cost?.available!==undefined?'Saldo '+cost.available:undefined));
    if(entry.maxUsesPerRest)add(Clock,'Usos',entry.maxUsesPerRest+' por descanso '+(entry.restType==='curto'?'curto':'longo'));
    add(Clock,'Duração',entry.duration|| (entry.requiresConcentration?'Concentração':undefined),entry.requiresConcentration&&entry.duration?'Exige concentração':undefined);
    if(entry.aoeShape)add(Focus,'Área',shapes[entry.aoeShape],entry.aoeTargetFilter==='exclude-allies'?'Exclui aliados':entry.aoeTargetFilter==='exclude-caster'?'Exclui o conjurador':undefined);
    if(entry.createsSurface)add(Flame,'Superfície',surfaces[entry.createsSurface]);
    if(entry.saveSkillId){
      const formula=entry.saveDcFormula||'12';
      const dc=bounds(formula);
      const value=dc&&dc.min===dc.max?String(Math.max(5,dc.min)):formatFormulaForDisplay(formula);
      add(ShieldCheck,skillName(entry.saveSkillId),'CD '+value,
        entry.damageFormula&&entry.damageType?.toLowerCase()!=='cura'?(entry.halfOnSuccess===false?'Sucesso evita o dano':'Sucesso reduz o dano à metade'):undefined);
      links.add('Perícia/'+entry.saveSkillId);
    }
    if(entry.applyConditionId)links.add('Condição/'+entry.applyConditionId);
  }
  if('range' in entry)add(Crosshair,'Alcance',entry.range);
  if('attackFormula' in entry&&entry.attackFormula)add(Swords,'Acerto',formatFormulaForDisplay(entry.attackFormula));
  if('damageFormula' in entry&&entry.damageFormula){
    const range=bounds(entry.damageFormula);
    const heal=entry.damageType?.toLowerCase()==='cura';
    add(Dices,heal?'Cura':'Dano base',formatFormulaForDisplay(entry.damageFormula),
      [range&&(range.min===range.max?String(range.min):range.min+'–'+range.max),entry.damageType].filter(Boolean).join(' · '));
  }
  if('weight' in entry){
    add(Weight,'Peso',String(entry.weight));
    add(Coins,'Valor',entry.valueGold+' ouro');
    if(entry.defenseBonus)add(Shield,'Defesa',(entry.defenseBonus>0?'+':'')+entry.defenseBonus+' CA');
    if(entry.maxCharges)add(Droplet,'Cargas',String(entry.maxCharges));
    if(entry.grantedAbilityId)links.add('Habilidade/'+entry.grantedAbilityId);
  }
  if('defaultAttributeId' in entry)add(BookOpen,'Atributo',book.attributes.find(a=>a.id===entry.defaultAttributeId)?.name);
  if('icon' in entry){
    for(const key of entry.grantedAbilityIds||[])links.add('Habilidade/'+key);
    if(entry.endOfTurnSave){
      const {dc,skillId}=entry.endOfTurnSave;
      add(ShieldCheck,'Fim do turno',skillName(skillId)+' · CD '+dc);
      links.add('Perícia/'+skillId);
    }
    const tick=entry.tickEffect;
    if(tick)add(Dices,tick.mode==='heal'?'Cura':'Dano',tick.formula,tick.trigger==='start'?'Início do turno':'Fim do turno');
    const economy=getConditionExtraEconomy([entry.id],campaign);
    if(economy.extraActions)add(Hourglass,'Ações',formatSigned(economy.extraActions));
    if(economy.extraBonusActions)add(Hourglass,'Ações bônus',formatSigned(economy.extraBonusActions));
    if(entry.resistances?.length)add(Shield,'Resistências',entry.resistances.join(', '));
    if(entry.immunities?.length)add(ShieldCheck,'Imunidades',entry.immunities.join(', '));
    if(entry.vulnerabilities?.length)add(Swords,'Vulnerabilidades',entry.vulnerabilities.join(', '));
    if(entry.preventsOpportunityAttacks)add(Shield,'Movimento','Sem ataques de oportunidade');
  }
  return <article className="rule-reference">
    {!floating&&<header><RuleMark entry={entry} size={29}/><div><small>{ruleKind(entry)}</small><h2>{entry.name}</h2></div>
      <button onClick={toggle} aria-label={pinned?'Desafixar':'Fixar'} aria-pressed={pinned}><Star fill={pinned?'currentColor':'none'}/></button>
      <button onClick={close} aria-label="Fechar"><X/></button></header>}
    <section>
      <p>{entry.description||'Sem descrição no compêndio.'}</p>
      {!!facts.length&&<dl>{facts.map(({Icon,label,value,note},i)=><div key={i}>
        <dt><Icon/>{label}</dt><dd>{value}{note&&<small>{note}</small>}</dd>
      </div>)}</dl>}
      {hero&&'actionType' in entry&&<small>Referência para {hero.name} · Consulta sem gastar recursos</small>}
      {[...links].map(key=>{
        const linked=rules.get(key);
        return linked&&<button key={key} className="rule-link" onClick={()=>visit(key)}>
          <RuleMark entry={linked}/>{linked.name}<ArrowUpRight/></button>;
      })}
    </section>
    {!floating&&<footer><button onClick={back}><ArrowLeft/>{depth?'Voltar':'Voltar à busca'}</button>
      <button className="rule-detach" onClick={detach} title="Deixar esta referência aberta enquanto usa o mapa"><PanelsTopLeft/>Manter no mapa</button>
    </footer>}
  </article>;
}
