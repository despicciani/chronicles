import {useEffect,useRef} from 'react';
import {Check,ChevronDown,LockKeyhole,Sparkles} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {featureAbilityIds} from '../shared/classProgression';
import {abilityFacts} from '../shared/levelSummary';
import type {Character} from '../shared/types';
import {AbilityIcon} from './AbilityIcon';

export function ClassPath({hero,jump}:{hero:Character;jump:{current:boolean}}){
  const {campaign,role,resolveAssetUrl}=useCampaignFields('campaign','role','resolveAssetUrl');
  const {abilities,classes}=campaign.compendium;
  const cls=classes.find(c=>c.id===hero.classId);
  const rows=[...cls?.levelFeatures||[]].sort((a,b)=>a.level-b.level);
  const next=rows.find(f=>f.level>hero.level)?.level;
  const box=useRef<HTMLElement>(null);
  const openedByShortcut=useRef(jump.current);
  useEffect(()=>{
    if(!openedByShortcut.current)return;
    const el=box.current;
    const page=el?.closest<HTMLElement>('.sheet-content');
    if(!el||!page)return;
    jump.current=false;
    el.focus({preventScroll:true});
    function align(){
      if(!el||!page)return;
      page.scrollTop+=el.getBoundingClientRect().top-page.getBoundingClientRect().top-12;
    }
    align();
    const active=el.querySelector<HTMLElement>('[data-current=true]');
    if(active&&active.parentElement)active.parentElement.scrollTop=Math.max(0,active.offsetTop-12);
    // The sheet may still be switching from a single column to a spread.
    const observer=new ResizeObserver(align);
    observer.observe(page);
    if(el.parentElement)observer.observe(el.parentElement);
    observer.observe(el);
    window.addEventListener('resize',align);
    const stop=()=>{observer.disconnect();window.removeEventListener('resize',align)};
    const timer=setTimeout(stop,2500);
    page.addEventListener('wheel',stop);
    page.addEventListener('pointerdown',stop);
    return ()=>{clearTimeout(timer);stop();page.removeEventListener('wheel',stop);page.removeEventListener('pointerdown',stop)};
  },[jump]);
  return <section ref={box} tabIndex={-1} className="class-path" aria-label="Progressão da classe">
    <header><img alt="" src="/vignettes/ascent.svg"/><small>Progressão da classe</small>
      <h3>{cls?.name||'Personalizada'} · Nível {hero.level}</h3>
      {next&&<span>Próxima etapa no nível {next}</span>}
    </header>
    {!rows.length&&<p>Nenhuma etapa cadastrada para esta classe.</p>}
    <ol>{rows.map((f,i)=>{
      const reached=f.level<=hero.level;
      const Mark=reached?Check:f.level===next?Sparkles:LockKeyhole;
      const linked=featureAbilityIds(f,abilities).map(id=>abilities.find(a=>a.id===id));
      return <li key={i} data-reached={reached} data-current={reached&&(!rows[i+1]||rows[i+1].level>hero.level)}>
        <Mark size={17}/><small>Nível {f.level} · {reached?'Desbloqueado':f.level===next?'A seguir':'Bloqueado'}</small>
        <h4>{f.featureName}</h4>
        <p>{f.description}</p>
        {linked.map((a,j)=>a&&(role==='gm'||a.publicToPlayers||hero.knownAbilityIds.includes(a.id))&&<details key={j}>
          <summary><AbilityIcon ability={a} resolveAssetUrl={resolveAssetUrl}/>{a.name}<ChevronDown size={16}/></summary>
          <p>{a.description}</p>
          <small>{[abilityFacts(a,campaign),a.range,a.duration].filter(Boolean).join(' · ')}</small>
        </details>)}
      </li>;
    })}</ol>
  </section>;
}
