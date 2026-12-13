import {useEffect,useMemo,useRef,useState} from 'react';
import {ChevronDown,ChevronUp,Star,X} from 'lucide-react';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {DraggablePanel,DragGripBadge} from './DraggablePanel';
import {RuleMark,RuleReference,ruleIndex,ruleKind} from './RuleReference';

const eventName='vigilia:consult-rule';
export function showRule(id:string){
  window.dispatchEvent(new CustomEvent(eventName,{detail:id}));
}

type Props={hidden:boolean;pins:string[];toggle:(id:string)=>void};
export function RuleDesk({hidden,pins,toggle}:Props){
  const {campaign,role,myCharacter,pendingAttackChoice,activeDuel,activeSavePrompt}=useCampaignFields(
    'campaign','role','myCharacter','pendingAttackChoice','activeDuel','activeSavePrompt');
  const [tabs,setTabs]=useState<string[]>([]);
  const [current,select]=useState('');
  const [folded,fold]=useState(false);
  const [expandedAim,setExpandedAim]=useState<typeof pendingAttackChoice>(null);
  const strip=useRef<HTMLDivElement>(null);
  const gm=role==='gm';
  const book=campaign.compendium;
  const active=tabs.length>0;
  const rules=useMemo(()=>active?ruleIndex(book,gm,gm?undefined:myCharacter):null,[active,book,gm,myCharacter]);

  function open(id:string){
    if(!id||typeof id!=='string')return;
    setTabs(old=>old.includes(id)?old:[...old,id]);
    select(id);
    fold(false);
    setExpandedAim(pendingAttackChoice);
  }
  useEffect(()=>{
    const receive=(e:Event)=>open((e as CustomEvent<string>).detail);
    window.addEventListener(eventName,receive);
    return ()=>window.removeEventListener(eventName,receive);
  },[pendingAttackChoice]);
  useEffect(()=>{
    if(rules)setTabs(old=>old.every(id=>rules.has(id))?old:old.filter(id=>rules.has(id)));
  },[rules,tabs]);
  const visible=tabs.filter(id=>rules?.has(id));
  const id=visible.includes(current)?current:visible[visible.length-1];
  const entry=rules?.get(id);
  const collapsed=folded||!!pendingAttackChoice&&expandedAim!==pendingAttackChoice;
  useEffect(()=>{
    strip.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[id,hidden,collapsed]);
  if(!rules||!entry||hidden||activeDuel||activeSavePrompt)return null;
  const pinned=pins.includes(id);
  function close(){
    const index=visible.indexOf(id);
    setTabs(visible.filter(key=>key!==id));
    select(visible[index-1]||visible[index+1]||'');
  }
  return <DraggablePanel storageKey="rule-desk" className="rule-desk">
    <aside aria-label="Referências no mapa" data-folded={collapsed}>
      <div className="rule-bar">
        <DragGripBadge/>
        <button className="rule-current" onClick={()=>{fold(!collapsed);setExpandedAim(pendingAttackChoice);}}
          title={entry.name} aria-expanded={!collapsed}>
          <RuleMark entry={entry} size={21}/>
          <span><small>{ruleKind(entry)}{visible.length>1?' · '+visible.length+' abertas':''}</small>
            <strong>{entry.name}</strong></span>
          {collapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}
        </button>
        <button aria-pressed={pinned} aria-label={pinned?'Remover dos favoritos':'Adicionar aos favoritos'} onClick={()=>toggle(id)}>
          <Star size={15} fill={pinned?'currentColor':'none'}/>
        </button>
        <button aria-label="Fechar referência" title="Fechar referência" onClick={close}><X size={17}/></button>
      </div>
      {!collapsed&&<>
        {visible.length>1&&<div ref={strip} className="rule-tabs" data-no-drag="true">
          {visible.map(key=><button key={key} aria-pressed={key===id} onClick={()=>select(key)}>
            {rules.get(key)!.name}</button>)}
        </div>}
        <RuleReference key={id} id={id} rules={rules} floating depth={0} close={close} back={close}
          visit={open} pinned={pinned} toggle={()=>toggle(id)}/>
      </>}
    </aside>
  </DraggablePanel>;
}
