import {BattleArchive} from './BattleArchive';
import {DuelReceipt} from './DuelReceipt';
import {tickLabel} from '../shared/turnTicks';
import {Hourglass} from 'lucide-react';
import {reviewOutcome} from './stage/OutcomeReview';
import {concealHealth,outcomeText,targetOutcome} from '../shared/combatOutcome';
import {chronicleReplays} from '../shared/strikeReels';
import {ChronicleReplay} from './ChronicleReplay';
import {sceneName} from './StrikeGallery';
import {useChatReading} from './useChatReading';
import {WhisperThreads} from './WhisperThreads';
import {audience,planMessage,whisperPair,whisperThreads} from '../shared/chat';
import './chat.css';
import { TokenPortrait } from './TokenPortrait';
import {CorrectionReview} from './CorrectionReview';
import {
  ArrowDown, Clapperboard, CheckCircle2, MapPinned, ShieldCheck, ShieldX, Diamond, DiamondMinus,
  Dices,
  Pencil,
  EyeOff,
  Flame,
  Heart,
  ImagePlus, Image as ChatAttachment,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquareQuote,
  Reply, Search,
  ScrollText,
  Send,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import React, { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { searchText } from '../utils/searchText';
import { maskHiddenNameForRole, maskHiddenNamesInText, } from '../shared/rulesEngine';
import { CombatLogEntry } from '../shared/types';
import {RollArchive,RollFaces} from './RollArchive';
import { type TrayDraft } from './DiceTray';
import { OrnateFrame } from './OrnateFrame';

interface RightSidebarProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const getEntityColorClass = (kind?: CombatLogEntry['actorKind']) => {
  if (kind === 'monster') return 'text-[#e07a7d] font-semibold';
  if (kind === 'npc') return 'text-[#d4ad5c] font-semibold';
  if (kind === 'hero') return 'text-[#8ec5f0] font-semibold';
  return 'text-[#c2b8a6] font-medium';
};

const getCategoryIcon = (cat: CombatLogEntry['category']) => {
  switch (cat) {
    case 'attack':
    case 'damage':
      return <Swords className="w-3 h-3 text-[#d6575b] shrink-0 mt-0.5" />;
    case 'heal':
      return <Heart className="w-3 h-3 text-[#4cb378] shrink-0 mt-0.5" />;
    case 'condition':
      return <Shield className="w-3 h-3 text-[#b589e6] shrink-0 mt-0.5" />;
    case 'death':
      return <Skull className="w-3 h-3 text-[#e05256] shrink-0 mt-0.5" />;
    case 'revive':
      return <Sparkles className="w-3 h-3 text-[#6fd49a] shrink-0 mt-0.5" />;
    case 'spell':
      return <Flame className="w-3 h-3 text-[#d4ad5c] shrink-0 mt-0.5" />;
    case 'xp':
    case 'levelup':
      return <Sparkles className="w-3 h-3 text-[#e8c683] shrink-0 mt-0.5" />;
    default:
      return <ScrollText className="w-3 h-3 text-[#8c8374] shrink-0 mt-0.5" />;
  }
};

export const RightSidebar: React.FC<RightSidebarProps> = ({ open, onOpen, onClose }) => {
  const {
    campaign,
    role,
    myPlayerId,
    myCharacter,
    connectedPlayers,
    applyDamage,
    updateCampaign,

    chatMessages,
    unreadChatCount,unreadChatIds,
    sendChatMessage,
    markChatRead,
    serverUrl,
    resolveAssetUrl, strikeReels, viewedMapId, activeDuel, activeSavePrompt, pendingManualRoll,
  } = useCampaignFields(
    'campaign', 'role', 'myPlayerId', 'myCharacter', 'connectedPlayers',
    'applyDamage', 'updateCampaign', 'chatMessages', 'unreadChatCount','unreadChatIds', 'sendChatMessage',
    'markChatRead', 'serverUrl', 'resolveAssetUrl', 'strikeReels', 'viewedMapId', 'activeDuel', 'activeSavePrompt', 'pendingManualRoll'
  );

  const [activeTab, setActiveTab] = useState<'combat' | 'dice' | 'chat'>('combat');
  const [historyQuery,setHistoryQuery] = useState('');
  const [onlyFilms,filterFilms]=useState(false);
  const [watching,watch]=useState<string>();
  const [newer,setNewer]=useState(false);
  const lastBottom=useRef(0);
  useEffect(()=>{watch(undefined);filterFilms(false);setHistoryQuery('');},[campaign.id,role,myPlayerId]);
  useEffect(()=>{if(!open||activeTab!=='combat')watch(undefined);},[open,activeTab]);
  const [combatFilter, setCombatFilter] = useState<'all' | 'combat' | 'effects'>('all');
  type Draft={text:string;image:{url:string;name:string}|null;speaker:string;label:string;private:boolean};
  const [drafts,storeDrafts]=useState(new Map<string,Draft>());
  const chatSession=useRef(0);
  const [chatInput, setChatInput] = useState('');
  const [chatRecipient, setChatRecipient] = useState<string>('');
  const [chatSearch,setChatSearch]=useState('');
  const [thread,selectThread]=useState('');
  const [onlyWhispers,setOnlyWhispers]=useState(false);
  const paused=useRef(false);
  const previousChatBottom=useRef(0);
  const [speech,setSpeech]=useState(false);
  const [sending,setSending]=useState(false);
  const [failure,chatError]=useState('');
  const entryField=useRef<HTMLInputElement>(null);
  const [gmSpeakerKey, setGmSpeakerKey] = useState<string>('');
  const [pendingChatImage, setPendingChatImage] = useState<{ url: string; name: string } | null>(
    null
  );
  const [uploadingChatImage, setUploadingChatImage] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  useLayoutEffect(()=>{
    selectThread('');storeDrafts(new Map());setSending(false);setUploadingChatImage(false);
    setChatRecipient('');setChatInput('');setPendingChatImage(null);setGmSpeakerKey('');
    setChatSearch('');setOnlyWhispers(false);chatError('');setLightboxImageUrl(null);setSpeech(false);
    return ()=>{chatSession.current++};
  },[campaign.id,role,myPlayerId]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatImageInputRef = useRef<HTMLInputElement | null>(null);
  const combatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!lightboxImageUrl) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setLightboxImageUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImageUrl]);

  const [correction,review]=useState<CombatLogEntry>();
  const correctionButton = (entry:CombatLogEntry) => role==='gm'&&entry.vitality&&(
    <button type="button" className="mt-1 flex items-center gap-1 text-[10px] text-[#d4ad5c] hover:underline"
      data-correct={entry.id} onClick={()=>review(entry)}>
      <Pencil size={11}/> Corrigir valor{entry.vitality.revision>0&&' · atual '+entry.vitality.amount}
    </button>
  );
  const combatEntries = campaign.combatLog || [];
  const tokensById = useMemo(() => new Map(campaign.maps.flatMap(map => map.tokens.map(token => [token.id, token] as const))), [campaign.maps]);
  const viewedMap=campaign.maps.find(m=>m.id===viewedMapId)??campaign.maps.find(m=>m.id===campaign.activeMapId);
  const groupedEvents = useMemo(() => {
    const groups = new Map<string, CombatLogEntry[]>();
    for (const row of combatEntries) {
      if (row.eventId && !row.eventTargetId && (row.saveResults || row.eventTargets)) groups.set(row.eventId, []);
    }
    for (const row of combatEntries) {
      if (row.eventId && row.eventTargetId) groups.get(row.eventId)?.push(row);
    }
    return groups;
  }, [combatEntries]);
  const reviewable=useMemo(()=>{
    const ids=new Set<string>();
    if(!open)return ids;
    const current=new Map(viewedMap?.tokens.map(t=>[t.id,t]));
    for(const entry of combatEntries){
      if(!entry.eventId)continue;
      const linked=entry.concentrationState?[entry]:groupedEvents.get(entry.eventId)||[];
      if([entry,...linked].some(r=>(r.mapId??r.vitality?.mapId) && (r.mapId??r.vitality?.mapId)!==viewedMap?.id))continue;
      for(const target of entry.saveResults||entry.eventTargets||[]){
        const token=current.get(target.tokenId);
        if(!token||role!=='gm'&&token.isHidden&&!token.visibleToCharacterIds?.includes(myCharacter?.id||''))continue;
        if(outcomeText(targetOutcome(entry,linked,token.id),concealHealth(token,campaign,role==='gm'))){
          ids.add(entry.id);
          break;
        }
      }
    }
    return ids;
  },[open,viewedMap,combatEntries,role,campaign,groupedEvents,myCharacter?.id]);
  const clips=useMemo(()=>chronicleReplays(combatEntries,strikeReels||[]),[combatEntries,strikeReels]);
  const filteredCombat = useMemo(
    () =>
      combatEntries.filter((e) => {
        if (e.eventId && e.eventTargetId && groupedEvents.has(e.eventId)) return false;
        const film=clips.get(e.id);
        if(onlyFilms&&!film)return false;
        if (historyQuery) {
          const group = [e,...(groupedEvents.get(e.eventId || '') || [])];
          const matches = group.some(row => searchText(maskHiddenNamesInText(
            [row.actorName,row.targetName,row.summary,row.detail,row.duelRoll?.title,row.duelRoll?.formula,row.duelRoll?.critical,row.duelRoll?.multiplier&&'Crítico',row.turnEffect&&tickLabel(row.turnEffect),film&&sceneName(film),
              ...(row.saveResults||row.eventTargets||[]).map(target=>maskHiddenNameForRole(target.name,role,campaign,target.tokenId))
            ].join(' '),role,campaign)).includes(searchText(historyQuery)));
          if (!matches) return false;
        }
        if (combatFilter === 'combat') {
          return (
            e.category === 'attack' ||
            e.category === 'damage' ||
            e.category === 'death' ||
            e.category === 'revive' ||
            e.category === 'spell'
          );
        }
        if (combatFilter === 'effects') {
          if(e.turnEffect)return true;
          return (
            !!groupedEvents.get(e.eventId || '')?.some(row => row.category === 'condition' || row.category === 'heal') ||
            e.category === 'condition' ||
            e.category === 'heal' ||
            e.category === 'xp' ||
            e.category === 'levelup'
          );
        }
        return true;
      }),
    [combatEntries, combatFilter, groupedEvents, historyQuery, role, campaign,clips,onlyFilms]
  );

  const latest=filteredCombat.at(-1)?.id;
  const goToLatest=()=>{
    const list=combatScrollRef.current;
    if(list){
      list.scrollTop=list.scrollHeight;
      lastBottom.current=list.scrollTop;
    }
    setNewer(false);
  };
  const viewKey=JSON.stringify([open,activeTab,combatFilter,onlyFilms,historyQuery]);
  const previousView=useRef('');
  useEffect(()=>{
    const changed=previousView.current!==viewKey;
    previousView.current=viewKey;
    if(!open||activeTab!=='combat')return;
    if(changed){
      watch(undefined);
      goToLatest();
    }else{
      const list=combatScrollRef.current;
      // A new log row can arrive before the browser dispatches the scroll event.
      const reading=list&&lastBottom.current-list.scrollTop>24;
      if(reading||watching)setNewer(!!latest);
      else goToLatest();
    }
  },[viewKey,latest]);
  useEffect(()=>{
    if(watching&&!filteredCombat.some(e=>e.id===watching&&clips.has(e.id)))watch(undefined);
  },[watching,filteredCombat,clips]);

  const recipientOptions=useMemo(()=>audience(connectedPlayers,campaign.characters,myPlayerId,role==='gm',campaign.gmName),
    [connectedPlayers,campaign.characters,campaign.gmName,myPlayerId,role]);
  const plan=planMessage(chatInput,!!pendingChatImage,recipientOptions,chatRecipient);
  const missing=chatRecipient&&!recipientOptions.some(d=>d.key===chatRecipient);
  const threads=useMemo(()=>whisperThreads(chatMessages,recipientOptions,myPlayerId,role==='gm',unreadChatIds),
    [chatMessages,recipientOptions,myPlayerId,role,unreadChatIds]);
  const focused=onlyWhispers&&thread?threads.get(thread):undefined;
  const reading=!!(onlyWhispers&&thread&&(!focused?.reply||focused.reply!==chatRecipient));
  const transcript=chatMessages.filter(m=>(!onlyWhispers||(m.isWhisper&&(!thread||JSON.stringify(whisperPair(m))===thread)))&&(!chatSearch.trim()||
    searchText([maskHiddenNameForRole(m.senderName,role,campaign,m.speakerTokenId),m.recipientName,m.text].join(' ')).includes(searchText(chatSearch))));
  const lastVisible=transcript.at(-1)?.id;
  const panel=useChatReading(open&&activeTab==='chat',transcript.map(m=>m.id),unreadChatIds,markChatRead);
  const firstPending=chatMessages.find(m=>unreadChatIds.has(m.id));
  const outside=unreadChatCount-transcript.filter(m=>unreadChatIds.has(m.id)).length;
  const jumping=useRef('');
  const focusMessage=(id:string,focus=true)=>{
    const el=Array.from(panel.current?.querySelectorAll<HTMLElement>('[data-message-id]')??[]).find(node=>node.dataset.messageId===id);
    if(!el)return false;
    el.scrollIntoView({block:'center'});
    if(focus)el.focus({preventScroll:true});
    return true;
  };
  useLayoutEffect(()=>{
    paused.current=false;previousChatBottom.current=0;
    if(!open||activeTab!=='chat')return;
    if(chatSearch)return;
    const requested=!!jumping.current;
    const first=jumping.current||transcript.find(m=>unreadChatIds.has(m.id))?.id;
    jumping.current='';
    if(first&&focusMessage(first,requested)){
      const el=panel.current!;
      paused.current=el.scrollHeight-el.scrollTop-el.clientHeight>30;
    }else if(!chatSearch)chatEndRef.current?.scrollIntoView({block:'nearest'});
  },[open,activeTab,thread,onlyWhispers,chatSearch]);
  useLayoutEffect(()=>{
    if(!open||activeTab!=='chat'||chatSearch||paused.current)return;
    const el=panel.current;
    if(!el)return;
    if(previousChatBottom.current-el.scrollTop>30){paused.current=true;return}
    el.scrollTop=el.scrollHeight;
  },[lastVisible]);
  useLayoutEffect(()=>{
    const el=panel.current;
    if(el)previousChatBottom.current=el.scrollHeight-el.clientHeight;
  },[open,activeTab,thread,onlyWhispers,chatSearch,lastVisible,!!firstPending]);
  function jumpToUnread(){
    if(!firstPending||focusMessage(firstPending.id))return;
    jumping.current=firstPending.id;
    selectThread('');setOnlyWhispers(false);setChatSearch('');
  }
  function address(key:string){
    if(sending||uploadingChatImage)return;
    if(key!==focused?.reply)selectThread('');
    if(key!==chatRecipient){
      const saved=drafts.get(key);
      const next=new Map(drafts);
      next.delete(key);
      if(chatInput.trim()||pendingChatImage){
        next.set(chatRecipient,{text:chatInput,image:pendingChatImage,speaker:gmSpeakerKey,
          private:plan.whisper,label:plan.to?.label||(plan.whisper?'Sussurro':'Mesa')});
      }
      storeDrafts(next);
      setChatInput(saved?.text??'');
      setPendingChatImage(saved?.image??null);
      setGmSpeakerKey(saved?.speaker??'');
    }
    setChatRecipient(key);
    chatError('');
    entryField.current?.focus();
  }

  const uploadChatImageFile = (file: File) => {
    if (sending||uploadingChatImage||!file||!file.type.startsWith('image/'))return;
    const scope=chatSession.current;
    setUploadingChatImage(true);
    const fallbackName = file.name || `imagem-${Date.now()}.png`;
    const reader = new FileReader();
    reader.onload = async () => {
      if(scope!==chatSession.current)return;
      const dataUrl = String(reader.result || '');
      if (!dataUrl) {
        setUploadingChatImage(false);
        return;
      }
      try {
        const base = serverUrl || '';
        const res = await fetch(`${base}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: fallbackName, dataUrl }),
        });
        if(scope!==chatSession.current)return;
        if (res.ok) {
          const data = (await res.json()) as { url: string; filename?: string };
          if(scope!==chatSession.current)return;
          setPendingChatImage({ url: data.url, name: data.filename || fallbackName });
        } else {
          setPendingChatImage({ url: dataUrl, name: fallbackName });
        }
      } catch {
        if(scope===chatSession.current)setPendingChatImage({ url: dataUrl, name: fallbackName });
      } finally {
        if(scope===chatSession.current)setUploadingChatImage(false);
      }
    };
    reader.onerror = () => {if(scope===chatSession.current)setUploadingChatImage(false)};
    reader.readAsDataURL(file);
  };

  const handleChatImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadChatImageFile(file);
    e.target.value = '';
  };

  const handleChatPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          uploadChatImageFile(file);
          return;
        }
      }
    }
  };

  const gmSpeakerOptions = useMemo(() => {
    if (role !== 'gm') return [];
    const activeMap =
      campaign.maps.find((m) => m.id === campaign.activeMapId) || campaign.maps[0];
    const opts: Array<{
      key: string;
      label: string;
      name: string;
      color: string;
      tokenId?: string;
      npcId?: string;
    }> = [];
    const seenNpcIds = new Set<string>();

    (activeMap?.tokens || [])
      .filter((t) => t.type === 'npc' || t.type === 'monster')
      .forEach((tok) => {
        if (tok.type === 'npc' && tok.referenceId) seenNpcIds.add(tok.referenceId);
        opts.push({
          key: `tok:${tok.id}`,
          label: `${tok.name} (${tok.type === 'monster' ? 'Monstro no mapa' : 'NPC no mapa'})`,
          name: tok.name,
          color: tok.color || '#d4ad5c',
          tokenId: tok.id,
          npcId: tok.type === 'npc' ? tok.referenceId : undefined,
        });
      });

    campaign.npcs.forEach((npc) => {
      if (seenNpcIds.has(npc.id)) return;
      const color =
        npc.tokenColor ||
        (npc.disposition === 'Hostil'
          ? '#ef4444'
          : npc.disposition === 'Aliado'
            ? '#22c55e'
            : '#d4ad5c');
      opts.push({
        key: `npc:${npc.id}`,
        label: `${npc.name} (NPC)`,
        name: npc.name,
        color,
        npcId: npc.id,
      });
    });

    return opts;
  }, [campaign.activeMapId, campaign.maps, campaign.npcs, role]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingChatImage) return;
    const trimmed = chatInput.trim();
    if (!trimmed && !pendingChatImage?.url) return;
    const selectedSpeaker =
      role === 'gm' && gmSpeakerKey
        ? gmSpeakerOptions.find((o) => o.key === gmSpeakerKey)
        : undefined;
    if(reading||plan.error||sending)return;
    const scope=chatSession.current;
    setSending(true);
    const outgoing=speech&&!plan.whisper&&!plan.say&&trimmed?'/falar '+trimmed:trimmed;
    const error=await sendChatMessage(outgoing,undefined,pendingChatImage?.url,{
      recipientKey:chatRecipient,
      speakerOverride:selectedSpeaker?{...selectedSpeaker,fireBubble:true}:undefined,
    });
    if(scope!==chatSession.current)return;
    setSending(false);
    if(error){chatError(error);return;}
    chatError('');
    setChatSearch('');
    if(!plan.whisper)setOnlyWhispers(false);
    setChatInput('');
    setPendingChatImage(null);
  };

  const trayDraft=useRef<TrayDraft>();
  const trayKey=JSON.stringify(['vigilia-dice',campaign.id,role,role==='gm'?'gm':myPlayerId]);

  const recentMiniFeed = combatEntries.slice(-3);

  // Collapsed State: Anchored top-right Chronicle Tab + Whisper-quiet Bottom-Right Mini Feed (zero overlap!)
  if (!open) {
    return (
      <>
        <div className="v-chronicle-toggle fixed top-[54px] right-3 z-25 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (unreadChatCount > 0) {
                setActiveTab('chat');

              }
              onOpen();
            }}
            className="rpg-rail rounded-md h-8 px-2.5 flex items-center gap-2 text-[11px] font-display font-semibold text-[#ece4d5] hover:border-[#d4ad5c]/65 cursor-pointer transition"
            title="Abrir Crônica (Combate, Dados e Chat) — Atalho: Tab"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#d4ad5c]" />
            <span>Crônica</span>
            {unreadChatCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-[#6b3fa0] text-white text-[9px] font-mono-dice font-bold leading-none">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            ) : (
              <kbd className="rpg-kbd hidden sm:inline-flex">Tab</kbd>
            )}
          </button>
        </div>

        {/* Quiet 3-line recent combat ticker (bottom-right, clicks open Chronicle > Combate) */}
        {recentMiniFeed.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('combat');
              onOpen();
            }}
            className="v-chronicle-toggle fixed bottom-[94px] right-3 z-20 w-[285px] text-left bg-[#0c0e15]/82 hover:bg-[#11141e]/94 border border-[#b89146]/22 hover:border-[#d4ad5c]/48 rounded-md px-2.5 py-2 space-y-1 transition cursor-pointer backdrop-blur-[4px]"
            title="Abrir Registro Completo na Crônica (Tab)"
          >
            <div className="flex items-center justify-between text-[9px] font-display uppercase tracking-[0.14em] text-[#8c8374]">
              <span>Últimos Eventos</span>
              <span className="font-mono-dice">{combatEntries.length}</span>
            </div>
            {recentMiniFeed.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-start gap-1.5 text-[11px] leading-tight truncate"
                style={{ opacity: idx === recentMiniFeed.length - 1 ? 1 : 0.65 }}
              >
                {getCategoryIcon(entry.category)}
                <span className="truncate">
                  <span
                    className={getEntityColorClass(entry.actorKind)}
                    style={
                      entry.actorKind === 'hero' && entry.actorColor
                        ? { color: entry.actorColor }
                        : undefined
                    }
                  >
                    {maskHiddenNameForRole(entry.actorName, role, campaign)}
                  </span>{' '}
                  <span className="text-[#d6cec0]">
                    {maskHiddenNamesInText(entry.summary, role, campaign)}
                  </span>
                  {entry.targetName && (
                    <>
                      {' '}
                      <span className={getEntityColorClass(entry.targetKind)}>
                        {maskHiddenNameForRole(entry.targetName, role, campaign)}
                      </span>
                    </>
                  )}
                </span>
              </div>
            ))}
          </button>
        )}
      </>
    );
  }

  return (
    <aside aria-label="Crônica da mesa" className="session-chronicle fixed top-[52px] right-3 bottom-[92px] z-30 w-[min(336px,calc(100vw-16px))] sm:w-[360px] animate-drawer-right pointer-events-auto">
      <OrnateFrame
        accentColor="#b89146"
        cornerSize={12}
        className="chronicle-ledger rpg-glass-panel rpg-grain rounded-lg h-full flex flex-col overflow-hidden"
      >
        {/* Header + 3-Tab Switcher */}
        <div
          className="ledger-masthead px-2.5 py-2 border-b flex items-center justify-between gap-2 shrink-0 bg-[#0d0f16]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div aria-label="Seções da crônica" role="group" className="grid grid-cols-3 gap-1 flex-1 min-w-0">
            <button
              type="button"
              aria-pressed={activeTab === 'combat'}
              onClick={() => setActiveTab('combat')}
              className={`px-2 py-1.5 rounded text-[11px] font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                activeTab === 'combat'
                  ? 'rpg-btn-primary'
                  : 'rpg-btn-ghost text-[#a69b88]'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Combate</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'dice'}
              onClick={() => setActiveTab('dice')}
              className={`px-2 py-1.5 rounded text-[11px] font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                activeTab === 'dice'
                  ? 'rpg-btn-primary'
                  : 'rpg-btn-ghost text-[#a69b88]'
              }`}
            >
              <Dices className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Dados</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'chat'}
              onClick={() => {
                setActiveTab('chat');

              }}
              className={`relative px-2 py-1.5 rounded text-[11px] font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                activeTab === 'chat'
                  ? 'rpg-btn-primary'
                  : 'rpg-btn-ghost text-[#a69b88]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Chat</span>
              {unreadChatCount > 0 && activeTab !== 'chat' && (
                <span className="px-1 py-0.2 rounded bg-[#6b3fa0] text-white text-[9px] font-mono-dice font-bold leading-none">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rpg-card w-7 h-7 rounded flex items-center justify-center text-[#a69b88] hover:text-[#ece4d5] cursor-pointer shrink-0"
            title="Recolher Crônica (Tab)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* TAB 1: UNIFIED COMBAT LOG */}
        {activeTab === 'combat' && (
          <>
            <div
              className="px-3 py-1.5 border-b flex items-center justify-between gap-2 bg-[#0b0d13] shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-1 text-[10px]">
                {(
                  [
                    { id: 'all', label: 'Tudo' },
                    { id: 'combat', label: 'Combate' },
                    { id: 'effects', label: 'Cura / Efeitos' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCombatFilter(f.id)}
                    aria-pressed={combatFilter === f.id}
                    className={`px-2 py-0.5 rounded font-display font-semibold cursor-pointer transition ${
                      combatFilter === f.id
                        ? 'bg-[#221d14] text-[#e8c683] border border-[#b89146]/50'
                        : 'text-[#8c8374] hover:text-[#ece4d5]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <BattleArchive reports={campaign.battleReports??[]}/>
              {role === 'gm' && combatEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateCampaign((prev) => ({ ...prev, combatLog: [] }))}
                  className="p-1 rounded text-[#b35c60] hover:text-[#f0a5a8] hover:bg-[#2d1012] cursor-pointer transition"
                  title="Limpar registro de combate"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="chronicle-search">
              <input type="search" aria-label="Pesquisar na Crônica" className="rpg-input px-2 py-1 text-xs" placeholder="Buscar nome, magia ou golpe" value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)}/>
              <button type="button" aria-pressed={onlyFilms} onClick={()=>filterFilms(!onlyFilms)}
                title="Mostrar só acontecimentos com cenas desta sessão"><Clapperboard size={14}/> Cenas</button>
            </div>
            <div
              aria-label="Acontecimentos" ref={combatScrollRef}
              onScroll={event=>{
                const el=event.currentTarget;
                lastBottom.current=el.scrollHeight-el.clientHeight;
                if(lastBottom.current-el.scrollTop<=24)setNewer(false);
              }}
              className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-0 bg-[#090b10]"
            >
              {filteredCombat.length === 0 ? (
                <div className="text-center italic text-[#6c6457] py-12 font-lore text-sm px-4">
                  {historyQuery ? 'Nenhum acontecimento encontrado.' : onlyFilms?'Nenhuma cena neste filtro. Os bons golpes desta sessão aparecerão aqui.':'As ações de combate, magias, condições, mortes e XP aparecerão registradas nesta crônica.'}
                </div>
              ) : (
                filteredCombat.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2 px-2.5 py-1.5 rounded bg-[#10131c]/80 border border-[#b89146]/10 hover:border-[#b89146]/25 transition text-[11px] leading-snug"
                    title={maskHiddenNamesInText(entry.detail || entry.summary, role, campaign)}
                  >
                    {getCategoryIcon(entry.category)}
                    {entry.gmOnly&&<EyeOff size={12} aria-label="Só o mestre"/>}
                    <div className="min-w-0 flex-1">
                      {entry.turnEffect&&<div className="chronicle-tick" data-phase={entry.turnEffect.phase}>
                        <Hourglass size={12}/><span>{tickLabel(entry.turnEffect)}</span>
                      </div>}
                      <span
                        className={getEntityColorClass(entry.actorKind)}
                        style={
                          entry.actorKind === 'hero' && entry.actorColor
                            ? { color: entry.actorColor }
                            : undefined
                        }
                      >
                        {maskHiddenNameForRole(entry.actorName, role, campaign)}
                      </span>{' '}
                      <span
                        className={
                          entry.category === 'death'
                            ? 'text-[#f08b8e] font-semibold'
                            : entry.category === 'heal' || entry.category === 'revive'
                              ? 'text-[#86d9a8]'
                              : entry.category === 'condition'
                                ? 'text-[#c9a8f0]'
                                : entry.category === 'xp' || entry.category === 'levelup'
                                  ? 'text-[#e8c683] font-semibold'
                                  : 'text-[#ddd5c7]'
                        }
                      >
                        {maskHiddenNamesInText(entry.summary, role, campaign)}
                      </span>
                      {entry.targetName && (
                        <>
                          {' '}
                          <span
                            className={getEntityColorClass(entry.targetKind)}
                            style={
                              entry.targetKind === 'hero' && entry.targetColor
                                ? { color: entry.targetColor }
                                : undefined
                            }
                          >
                            {maskHiddenNameForRole(entry.targetName, role, campaign)}
                          </span>
                        </>
                      )}
                      {entry.parcel && <details className="chronicle-event">
                        <summary>Comprovante de entrega</summary>
                        <ul>{entry.parcel.items.map((item,i)=><li key={i}>{item.quantity}× {item.name}{item.charges!=null?' · '+item.charges+' cargas':''}</li>)}
                          {entry.parcel.gold>0&&<li>{entry.parcel.gold} PO</li>}</ul>
                      </details>}
                      {(entry.saveResults || entry.eventTargets) && <details className="chronicle-event">
                        <summary>Resultados por alvo ({(entry.saveResults || entry.eventTargets)!.length})</summary>
                        {reviewable.has(entry.id)&&
                          <button type="button" className="chronicle-review" title="Mostra os resultados nas posições atuais, só na sua tela"
                            disabled={!!activeDuel||!!activeSavePrompt||!!pendingManualRoll}
                            onClick={()=>reviewOutcome(entry.eventId!)}><MapPinned size={14}/> Rever no mapa</button>}
                        <ul>{(entry.saveResults || entry.eventTargets)!.map(target => {
                          const save = entry.saveResults?.find(t => t.tokenId === target.tokenId);
                          const linked = (groupedEvents.get(entry.eventId || '') || []).filter(r => r.eventTargetId === target.tokenId);
                          const sourceMap=entry.mapId??linked.find(row=>row.mapId)?.mapId??linked.find(row=>row.vitality?.mapId)?.vitality?.mapId;
                          const token = sourceMap ? campaign.maps.find(m=>m.id===sourceMap)?.tokens.find(t=>t.id===target.tokenId):tokensById.get(target.tokenId);
                          const hideHealth=concealHealth(token,campaign,role==='gm');
                          const {hp,ward,calculated,focus:concentration}=targetOutcome(entry,entry.concentrationState?[entry,...linked]:linked,target.tokenId);
                          const visible = role === 'gm' || !!token && (!token.isHidden || !!myCharacter && token.visibleToCharacterIds?.includes(myCharacter.id));
                          const name = maskHiddenNameForRole(target.name, role, campaign, target.tokenId);
                          const reveal = visible && name !== '???';
                          const hero = token?.type === 'character' ? campaign.characters.find(c => c.id === token.referenceId) : undefined;
                          const image = hero?.portraitUrl || token?.imageUrl;
                          return <li key={target.tokenId} className="chronicle-target">
                            <span className="chronicle-portrait" aria-hidden="true"><TokenPortrait name={reveal ? name : '???'}
                              imageUrl={reveal ? image : undefined} frameStyle={reveal ? hero?.tokenFrameStyle || token?.frameStyle : 'runic'}
                              playerColor={reveal ? hero?.playerColor || token?.color || '#736958' : '#625e57'} sizePx={30}/></span>
                            <div className="chronicle-target-body"><strong>{name}</strong>
                            {save && <span data-save={save.status}>{entry.conditionVerdict==='skipped'?'Teste dispensado · condição mantida':
                              save.status === 'pending' ? 'Aguardando teste' : save.status === 'passed'
                                ? <><ShieldCheck size={14}/> {save.legendarySuccess?'Resistência Lendária':entry.conditionVerdict==='ended'?'Passou · condição encerrada':'Passou'}</>
                                : <><ShieldX size={14}/> {entry.conditionVerdict==='kept'?'Falhou · condição mantida':entry.conditionVerdict==='choice'?'Falhou · aguardando decisão':'Falhou'}</>}{save.total !== undefined && ' · ' + save.total}</span>}
                            {!!save?.inspirationHistory?.length&&<small className="save-inspiration-choice">
                              Inspiração · {save.inspirationHistory.join(' → ')} → {save.total??'…'}
                            </small>}
                            <div className="chronicle-impact" data-linked={!!concentration && calculated!==undefined}>
                            {!hideHealth&&(hp!==undefined?<div className="chronicle-vitals">
                              <span><Heart size={12}/>{hp?'−'+hp+' PV':'Sem perda de PV'}</span>
                              {!!ward&&<span><Shield size={12}/>−{ward} temporários</span>}
                            </div>:calculated!==undefined?<div>{calculated} de dano calculado</div>:
                              !entry.concentrationState&&save&&save.status!=='pending'&&save.damageToApply>0?
                                <div>{save.damageToApply+(save.applied?' de dano calculado':' de dano pendente')}</div>:null)}
                            {concentration && <div className="chronicle-focus" data-state={concentration}>{concentration === 'lost' ? <><DiamondMinus size={13}/> Perdeu a concentração</> : concentration === 'held' ? <><Diamond size={13}/> Manteve a concentração</> : 'Concentração em teste'}</div>}
                            </div>
                            {linked.map(row => <div key={row.id}>
                              {(!hideHealth&&row.correctionOf || row.category === 'heal' || row.category === 'death' || (row.category === 'condition' && !row.concentrationState)) && maskHiddenNamesInText(row.summary, role, campaign)}
                              {!hideHealth&&row.duelRoll?<DuelReceipt row={row} title={maskHiddenNamesInText(row.duelRoll.title,role,campaign)}/>:!hideHealth&&row.detail && <details className="damage-account"><summary>{row.vitality?.revision ? 'Ver cálculo original' : 'Ver cálculo'}</summary>{maskHiddenNamesInText(row.detail, role, campaign)}</details>}
                              {correctionButton(row)}
                            </div>)}
                            </div>
                          </li>;
                        })}</ul>
                      </details>}
                      {correctionButton(entry)}
                      {clips.has(entry.id)&&<ChronicleReplay cue={clips.get(entry.id)!} expanded={watching===entry.id}
                        toggle={()=>watch(watching===entry.id?undefined:entry.id)}/>}
                      {entry.duelRoll?<DuelReceipt row={entry} title={maskHiddenNamesInText(entry.duelRoll.title,role,campaign)}/>:entry.detail && (entry.category === 'damage'||entry.turnEffect) && <details className="damage-account">
                        <summary>{entry.vitality?.revision ? 'Ver cálculo original' : 'Ver cálculo'}</summary>{maskHiddenNamesInText(entry.detail, role, campaign)}
                      </details>}
                      {!entry.duelRoll && entry.detail && !entry.turnEffect && entry.category !== 'damage' && (
                        <div className="text-[10px] text-[#8c8374] font-mono-dice truncate mt-0.5">
                          {maskHiddenNamesInText(entry.detail, role, campaign)}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            {newer&&latest&&<button className="chronicle-latest" onClick={()=>{watch(undefined);goToLatest();requestAnimationFrame(goToLatest);}}>
              <ArrowDown size={14}/> Ir ao mais recente
            </button>}
          </>
        )}

        {/* TAB 2: DICE TRAY & ROLL HISTORY */}
        {activeTab === 'dice' && (
          <RollArchive key={trayKey} campaign={campaign} role={role}
            storageKey={trayKey} draft={trayDraft}>
            {(visibleLogs,reuse)=><>
              {visibleLogs.map((entry) => {
                const isHeal = entry.damageType?.toLowerCase() === 'cura';
                return (
                  <div
                    key={entry.id}
                    className={`archive-entry rpg-card rounded-md p-2.5 text-xs ${
                      entry.isSecret ? 'border-[#9561ce]/45 bg-[#161024]' : ''
                    } ${entry.isCrit ? 'border-[#d4ad5c]/75' : ''}`}
                    style={
                      entry.rollerColor && !entry.isSecret
                        ? { borderLeftWidth: '2px', borderLeftColor: entry.rollerColor }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {entry.isSecret && <EyeOff className="w-3 h-3 text-[#b589e6] shrink-0" />}
                        <span className="font-semibold text-[#ece4d5] truncate">
                          {maskHiddenNameForRole(entry.rollerName, role, campaign)}
                        </span>
                        <span className="text-[10px] text-[#6c6457]">• {entry.timestamp}</span>
                      </div>
                      <span className="font-mono-dice text-[10px] px-1.5 py-0.5 rounded bg-[#090b10] text-[#a69b88] border border-[#b89146]/15">
                        {entry.formula}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="font-display font-semibold text-xs text-[#d4ad5c] truncate">
                        {maskHiddenNamesInText(entry.title, role, campaign)}{entry.difficulty !== undefined && entry.checkPassed !== undefined && ` · CD ${entry.difficulty} · ${entry.checkPassed ? "Passou" : "Falhou"}`}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.isCrit && (
                          <span className="px-1.5 py-0.5 rounded bg-[#2a210f] border border-[#d4ad5c]/50 text-[#e8c683] font-display font-bold text-[9px] uppercase tracking-wider">
                            Crítico
                          </span>
                        )}
                        {entry.isFumble && (
                          <span className="px-1.5 py-0.5 rounded bg-[#2e1114] border border-[#9e2427]/55 text-[#f09a9d] font-display font-bold text-[9px] uppercase tracking-wider">
                            Falha
                          </span>
                        )}
                        <span className="text-lg font-mono-dice font-extrabold leading-none text-[#f4ede0]">
                          {entry.total}
                        </span>
                      </div>
                    </div>

                    {(() => {
                      const matchedTargetToken = entry.targetTokenId
                        ? campaign.maps
                            .flatMap((m) => m.tokens)
                            .find((t) => t.id === entry.targetTokenId)
                        : undefined;
                      const matchedNpc =
                        matchedTargetToken?.type === 'npc' && matchedTargetToken.referenceId
                          ? campaign.npcs.find((n) => n.id === matchedTargetToken.referenceId)
                          : entry.targetName
                            ? campaign.npcs.find(
                                (n) => n.name.toLowerCase() === entry.targetName!.toLowerCase()
                              )
                            : undefined;
                      const matchedMon =
                        matchedTargetToken?.type === 'monster' && matchedTargetToken.referenceId
                          ? campaign.compendium.monsters.find(
                              (m) => m.id === matchedTargetToken.referenceId
                            )
                          : entry.targetName
                            ? (() => {
                                const baseName = entry.targetName!
                                  .replace(/\s+#\d+$/, '')
                                  .trim()
                                  .toLowerCase();
                                return campaign.compendium.monsters.find(
                                  (m) => m.name.trim().toLowerCase() === baseName
                                );
                              })()
                            : undefined;
                      const isTargetPlayerChar =
                        matchedTargetToken?.type === 'character' ||
                        Boolean(
                          entry.targetName &&
                            campaign.characters.some(
                              (c) =>
                                c.name.toLowerCase() === entry.targetName!.toLowerCase() ||
                                c.name.split(' ')[0].toLowerCase() === entry.targetName!.toLowerCase()
                            )
                        );
                      const legacyHideAc = matchedNpc?.hideAcFromPlayers ?? matchedMon?.hideAcFromPlayers ??
                        !campaign.settings.showEnemyAcToPlayers;
                      const hideTargetAc =
                        role !== 'gm' && (matchedTargetToken
                          ? matchedTargetToken.type !== 'character' && (matchedTargetToken.hideAcFromPlayers ??
                            (matchedTargetToken.type === 'npc' ? matchedNpc : matchedMon)?.hideAcFromPlayers ??
                            !campaign.settings.showEnemyAcToPlayers)
                          : Boolean(entry.targetTokenId) || (!isTargetPlayerChar && legacyHideAc));
                      const rawSafeDetails = hideTargetAc
                        ? (entry.details || '')
                            .replace(/\bvs\s+CA\s+\d+/gi, 'vs CA ??')
                            .replace(/\bCA\s+\d+/gi, 'CA ??')
                        : entry.details;
                      const safeDetails = maskHiddenNamesInText(rawSafeDetails, role, campaign);

                      return (
                        <>
                          {entry.targetName && (
                            <div className="mt-1.5 flex items-center justify-between px-2 py-1 rounded rpg-well text-[11px]">
                              <span className="text-[#a69b88] truncate">
                                Alvo:{' '}
                                <strong className="text-[#ece4d5]">
                                  {maskHiddenNameForRole(
                                    entry.targetName,
                                    role,
                                    campaign,
                                    entry.targetTokenId
                                  )}
                                </strong>
                                {entry.targetDefense != null
                                  ? ` (CA ${hideTargetAc ? '??' : entry.targetDefense})`
                                  : ''}
                              </span>
                              {entry.hitStatus === 'hit' && (
                                <span className="text-[#5fc78c] font-display font-bold flex items-center gap-1 text-[10px] uppercase shrink-0">
                                  <CheckCircle2 className="w-3 h-3" /> Acertou
                                </span>
                              )}
                              {entry.hitStatus === 'miss' && (
                                <span className="text-[#e07a7d] font-display font-bold flex items-center gap-1 text-[10px] uppercase shrink-0">
                                  <ShieldAlert className="w-3 h-3" /> Errou
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-1 text-[11px] leading-snug text-[#a69b88]">
                            {safeDetails}
                          </div>
                        </>
                      );
                    })()}

                    <RollFaces reuse={reuse} entry={entry} title={maskHiddenNamesInText(entry.title,role,campaign)}/>
                    {entry.damageTotal &&
                      entry.damageTotal > 0 &&
                      entry.hitStatus !== 'miss' &&
                      entry.targetTokenId &&
                      role === 'gm' && (
                        <div
                          className="mt-2 pt-2 border-t flex flex-wrap gap-1.5"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {isHeal ? (
                            <button
                              type="button"
                              onClick={() =>
                                applyDamage(entry.targetTokenId!, entry.damageTotal!, true, entry.id)
                              }
                              disabled={entry.applied}
                              className="px-2 py-1 rounded bg-[#18472e] hover:bg-[#1f5c3c] border border-[#3ea66b]/50 text-[#d8f5e5] text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              <Heart className="w-3 h-3" />
                              {entry.applied ? 'Cura Aplicada' : `Curar ${entry.damageTotal} PV`}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  applyDamage(
                                    entry.targetTokenId!,
                                    entry.damageTotal!,
                                    false,
                                    entry.id,
                                    entry.damageType
                                  )
                                }
                                disabled={entry.applied}
                                className="rpg-btn-crimson px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                              >
                                <Swords className="w-3 h-3" />
                                {entry.applied
                                  ? 'Aplicado'
                                  : `Aplicar ${entry.damageTotal} (${entry.damageType || 'Dano'})`}
                              </button>
                              {!entry.applied && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    applyDamage(
                                      entry.targetTokenId!,
                                      Math.floor(entry.damageTotal! / 2),
                                      false,
                                      entry.id,
                                      entry.damageType
                                    )
                                  }
                                  className="rpg-card px-2 py-1 rounded text-[11px] font-semibold cursor-pointer"
                                >
                                  Metade ({Math.floor(entry.damageTotal / 2)})
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                  </div>
                );
              })}

            </>}
          </RollArchive>
        )}

        {/* TAB 3: RP CHAT & PRIVATE WHISPERS */}
        {activeTab === 'chat' && (
          <>
            <div className="v-chat-tools">
              <label><Search/><input type="search" placeholder="Buscar no chat" aria-label="Buscar no chat" value={chatSearch} onChange={e=>setChatSearch(e.target.value)}/></label>
              <button aria-pressed={onlyWhispers} onClick={()=>{selectThread('');setOnlyWhispers(!onlyWhispers)}}><Lock/>Sussurros</button>
            </div>
            {onlyWhispers&&<WhisperThreads conversations={threads} selected={thread} busy={sending||uploadingChatImage}
              choose={key=>{
                const peer=threads.get(key)?.reply;
                if(peer)address(peer);
                selectThread(key);setChatSearch('');
              }}/>}
            <div ref={panel} onScroll={e=>{
              const el=e.currentTarget;
              paused.current=el.scrollHeight-el.scrollTop-el.clientHeight>30;
            }} className="chat-transcript flex-1 overflow-y-auto p-3 space-y-2 min-h-0 bg-[#090b10]">
              {transcript.map((msg) => {
                const other=msg.senderPlayerId===myPlayerId?
                  (msg.isWhisper?(msg.recipientPlayerId?'player:'+msg.recipientPlayerId:'gm'):''):
                  msg.senderRole==='gm'?'gm':'player:'+msg.senderPlayerId;
                const reply=recipientOptions.find(r=>r.key===other);
                return (
                <div
                  key={msg.id}
                  tabIndex={-1}
                  data-message-id={msg.id}
                  data-unread={unreadChatIds.has(msg.id)||undefined}
                  data-side={focused?(msg.senderRole==='gm'?'gm':'player:'+msg.senderPlayerId)===focused.right?'right':'left':undefined}
                  data-channel={msg.isWhisper ? 'whisper' : 'table'}
                  className={`rounded-md p-2.5 text-xs border ${
                    msg.isWhisper
                      ? 'border-[#9561ce]/45 bg-[#171124]'
                      : 'rpg-card'
                  }`}
                  style={
                    !msg.isWhisper
                      ? { borderLeftWidth: '2px', borderLeftColor: msg.senderColor || '#d4ad5c' }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {msg.isWhisper && <Lock className="w-3 h-3 text-[#b589e6] shrink-0" />}
                      <span
                        className="font-display font-bold truncate"
                        style={{
                          color: msg.isWhisper ? '#d2b4f8' : msg.senderColor || '#d4ad5c',
                        }}
                      >
                        {maskHiddenNameForRole(msg.senderName, role, campaign, msg.speakerTokenId)}
                      </span>
                      {msg.isWhisper && msg.recipientName && (
                        <span className="text-[10px] text-[#b589e6] truncate">
                          → {msg.recipientName}
                        </span>
                      )}
                    </div>
                    {reply&&<button type="button" className="v-chat-reply" title={'Sussurrar para '+reply.label}
                      disabled={sending||uploadingChatImage} onClick={()=>address(reply.key)}><Reply/></button>}
                    <span className="text-[10px] text-[#b7a995] font-mono-dice shrink-0">
                      {msg.timestamp}
                    </span>
                  </div>
                  {msg.text && (
                    <p
                      className={`mt-1 text-xs whitespace-pre-wrap break-words leading-relaxed ${
                        msg.isWhisper ? 'text-[#e3d2f8] italic font-lore text-sm' : 'text-[#e6dfd1]'
                      }`}
                    >
                      {msg.text}
                    </p>
                  )}
                  {msg.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxImageUrl(resolveAssetUrl(msg.imageUrl))}
                      className="mt-1.5 group relative block w-full overflow-hidden rounded border border-[#b89146]/30 bg-black/50 hover:border-[#d4ad5c]/75 transition cursor-zoom-in"
                      title="Clique para ampliar a imagem"
                    >
                      <img
                        src={resolveAssetUrl(msg.imageUrl)}
                        alt="Imagem enviada no chat"
                        className="max-h-52 w-full object-contain bg-black/40"
                        loading="lazy"
                      />
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-[#b89146]/40 text-[9px] font-display text-[#e8c683] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                        <Maximize2 className="w-2.5 h-2.5" /> Ampliar
                      </span>
                    </button>
                  )}
                </div>
              );})}
              {!transcript.length&&chatMessages.length>0&&<div className="v-chat-empty">
                <MessageSquare/>Nenhuma mensagem com esses filtros.
                <button onClick={()=>{setChatSearch('');setOnlyWhispers(false);selectThread('');}}>Ver todas</button>
              </div>}
              {chatMessages.length === 0 && (
                <div className="text-center py-12 px-4 text-xs space-y-2 text-[#6c6457]">
                  <MessageSquare className="w-6 h-6 mx-auto opacity-40" />
                  <p className="font-lore italic text-sm">Nenhuma mensagem na crônica de RP.</p>
                  <p className="text-[11px] opacity-80">
                    Use <code className="px-1 py-0.5 rounded bg-[#141722] text-[#e8c683]">/falar texto</code> para balão no token, <code className="px-1 py-0.5 rounded bg-[#141722] text-[#c9a8f0]">/w Mestre texto</code> para sussurro, ou <code className="px-1 py-0.5 rounded bg-[#141722] text-[#e8c683]">Ctrl+V</code> para foto.
                  </p>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {firstPending&&<button type="button" className="chat-unread" onClick={jumpToUnread}>
              <MessageSquare/><strong>{unreadChatCount} {unreadChatCount===1?'não lida':'não lidas'}</strong>
              {outside>0&&<small>· {outside===unreadChatCount?'':outside+' '}fora do filtro</small>}
              <span>Ver primeira</span>
            </button>}
            {!reading&&<form
              onSubmit={handleChatSubmit}
              className="chat-composer p-2.5 border-t space-y-2 shrink-0 bg-[#0d0f16]"
              data-channel={plan.whisper ? 'whisper' : 'table'}
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {!plan.whisper&&(role==='player'&&myCharacter||onlyWhispers)&&<div className="v-chat-public">
                <span>Todos na mesa</span>
                {role==='player'&&myCharacter&&<button type="button" aria-pressed={speech||!!plan.say} disabled={!!plan.say||sending}
                  title="Mostrar a fala sobre seu token" onClick={()=>setSpeech(!speech)}><MessageSquareQuote/>Balão no mapa</button>}
              </div>}
              {plan.whisper&&<div className="v-chat-audience">
                <Lock/><span>{plan.to?'Para '+plan.to.label:'Sussurro'}
                {plan.to?.playerId&&role!=='gm'&&<small>O mestre também recebe.</small>}</span>
              </div>}
              {(failure||plan.error)&&<p className="v-chat-warning" role="alert">{failure||plan.error}</p>}
              {role === 'gm' && gmSpeakerOptions.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <MessageSquareQuote
                    className={`w-3.5 h-3.5 shrink-0 ${
                      gmSpeakerKey ? 'text-[#e8c683]' : 'text-[#6c6457]'
                    }`}
                  />
                  <select
                    value={gmSpeakerKey}
                    onChange={(e) => setGmSpeakerKey(e.target.value)}
                    className="rpg-input w-full py-1 text-[11px]"
                    title="Falar como Mestre ou assumir a voz de um NPC/Monstro (com balão no token!)"
                  >
                    <option value="">Falar como: {campaign.gmName || 'Mestre'}</option>
                    {gmSpeakerOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        Falar como: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Lock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    chatRecipient ? 'text-[#b589e6]' : 'text-[#6c6457]'
                  }`}
                />
                <select
                  value={chatRecipient}
                  aria-label="Destinatário da mensagem"
                  disabled={sending||uploadingChatImage}
                  onChange={(e) => address(e.target.value)}
                  className="rpg-input w-full py-1 text-[11px]"
                >
                  <option value="">Todos na mesa</option>
                  {missing&&<option disabled value={chatRecipient}>Destinatário indisponível</option>}
                  {recipientOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {drafts.size>0&&<nav className="chat-drafts" aria-label="Rascunhos desta sessão">
                <strong>Rascunhos</strong>
                {Array.from(drafts,([key,d])=>{
                  const name=recipientOptions.find(o=>o.key===key)?.label||d.label;
                  return <button type="button" key={key} title={'Retomar · '+name+(d.image?' · Com imagem':'')} disabled={sending||uploadingChatImage} onClick={()=>address(key)}>
                    {d.private?<Lock/>:<MessageSquare/>}<span>{name}</span>
                    {d.image&&<ChatAttachment aria-label="Com imagem"/>}
                  </button>
                })}
              </nav>}
              {(uploadingChatImage || pendingChatImage) && (
                <div className="flex items-center gap-2 p-1.5 rounded bg-[#121622] border border-[#b89146]/35">
                  {uploadingChatImage ? (
                    <div className="flex items-center gap-2 text-[11px] text-[#d4ad5c] px-1 py-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Enviando imagem...</span>
                    </div>
                  ) : pendingChatImage ? (
                    <>
                      <img
                        src={resolveAssetUrl(pendingChatImage.url)}
                        alt={pendingChatImage.name}
                        className="w-10 h-10 rounded object-cover border border-[#b89146]/40 shrink-0 bg-black/50"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-[#ece4d5] truncate">
                          {pendingChatImage.name}
                        </div>
                        <div className="text-[10px] text-[#8c8374]">
                          Pronta para enviar (legenda opcional)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingChatImage(null)}
                        className="p-1 rounded text-[#a69b88] hover:text-[#f09a9d] hover:bg-[#2d1012] cursor-pointer shrink-0"
                        title="Remover imagem anexada"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : null}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <input
                  ref={chatImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleChatImageChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => chatImageInputRef.current?.click()}
                  disabled={sending||uploadingChatImage}
                  className="rpg-card h-[34px] px-2.5 rounded text-xs flex items-center justify-center text-[#d4ad5c] hover:text-[#f0d89e] hover:border-[#d4ad5c]/55 cursor-pointer disabled:opacity-40 shrink-0 transition"
                  title="Enviar imagem do PC (ou use Ctrl+V no campo de texto)"
                >
                  {uploadingChatImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="text"
                  value={chatInput}
                  ref={entryField} readOnly={sending}
                  aria-label={plan.whisper ? 'Escrever sussurro' : 'Escrever mensagem'}
                  onChange={(e) => {setChatInput(e.target.value);chatError('');}}
                  onPaste={sending?undefined:handleChatPaste}
                  placeholder={
                    pendingChatImage
                      ? 'Legenda opcional...'
                      : chatRecipient
                        ? `Sussurrar para ${plan.to?.name||'…'} (ou Ctrl+V)...`
                        : gmSpeakerKey
                          ? 'Fala do personagem (gera balão no token)...'
                          : 'Chat, /falar (balão), /w Nome, ou Ctrl+V...'
                  }
                  className="rpg-input flex-1 py-1.5 text-xs min-w-0"
                />
                <button
                  type="submit"
                  disabled={sending||!!plan.error||uploadingChatImage || (!chatInput.trim() && !pendingChatImage?.url)}
                  className="rpg-btn-primary h-[34px] px-3 rounded text-xs flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                  title={plan.whisper?'Enviar sussurro':'Enviar mensagem'}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>}
          </>
        )}
      </OrnateFrame>

      {/* Fullscreen Lightbox for Chat Images — rendered via Portal to document.body so sidebar transform/width NEVER clips it! */}
      {lightboxImageUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-modal-overlay="true"
            data-sub-overlay="true"
            className="fixed inset-0 z-[120] bg-[#040508]/92 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxImageUrl(null)}
          >
            <div
              className="relative max-w-[92vw] max-h-[90vh] flex flex-col items-center animate-modal-unfurl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxImageUrl(null)}
                className="absolute -top-3 -right-3 z-10 w-8 h-8 rounded-full bg-[#141722] border border-[#d4ad5c]/65 text-[#ece4d5] hover:bg-[#2a2316] flex items-center justify-center shadow-lg cursor-pointer"
                title="Fechar (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxImageUrl}
                alt="Imagem ampliada do chat"
                className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg border border-[#b89146]/50 shadow-[0_24px_80px_rgba(0,0,0,0.95)] bg-black/70"
              />
            </div>
          </div>,
          document.body
        )}
      {correction&&role==='gm'&&<CorrectionReview key={correction.id} entry={correction} close={()=>review(undefined)}/>}
    </aside>
  );
};
