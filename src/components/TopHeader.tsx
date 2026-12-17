import {CampRest} from './CampRest';
import { AbsentPlayers, useAbsentPlayers } from './AbsentPlayers';
import { FontSpecimen } from './FontSpecimen';
import {
  Database,
  Compass,
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Copy,
  Crown,
  Download,
  Eye,
  Globe,
  Keyboard,
  Moon,
  Palette,
  RotateCcw,
  Settings,
  Sun,
  Swords,
  Undo2,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { openAlertDialog, openConfirmDialog } from '../services/dialogs';
import { openEntitySheet } from '../services/entityWindows';
import { decodeRoomCode, PLAYER_COLOR_PALETTE } from '../shared/rulesEngine';
import { soundEngine } from '../utils/soundEngine';
import { volumes } from './GrimoireNavigation';
import { GrimoireModal } from './GrimoireModal';

export type ActiveModalType =
  | null
  | 'notes-archive'
  | 'sheet'
  | 'compendium'
  | 'bestiary'
  | 'npcs'
  | 'gm-shield'
  | 'diary'
  | 'quests'
  | 'soundboard';

interface TopHeaderProps {
  activeModal: ActiveModalType;
  setActiveModal: (modal: ActiveModalType) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ activeModal, setActiveModal }) => {
  const {
    campaign,
    setInLobby,
    isConnected,
    connectedClients,
    connectedPlayers: presence,
    runGmCommand,
    serverUrl,
    enterTableAsPlayer, myPlayerName,
    networkAddresses,
    publicTunnel,
    startPublicTunnel,
    stopPublicTunnel,
    myPlayerColor,
    setMyPlayerColor,
    myCharacter,
    role,
    hasGmPrivilege,
    setRole,
    activeCharacterId,
    setActiveCharacterId,
    targetTokenId,
    activeAmbientName,
    resetCampaign,
    importCampaign,
    canUndo,
    undoCount,
    undoLastAction,

  } = useCampaignFields(
    'campaign', 'setInLobby', 'isConnected', 'connectedClients', 'connectedPlayers', 'runGmCommand', 'serverUrl',
    'enterTableAsPlayer', 'myPlayerName', 'networkAddresses', 'publicTunnel', 'startPublicTunnel', 'stopPublicTunnel',
    'myPlayerColor', 'setMyPlayerColor', 'myCharacter', 'role', 'hasGmPrivilege', 'setRole',
    'activeCharacterId', 'setActiveCharacterId', 'targetTokenId', 'activeAmbientName',
    'resetCampaign', 'importCampaign', 'canUndo', 'undoCount', 'undoLastAction'
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const connectedPlayers = React.useMemo(()=>presence.filter(p=>!p.inLobby),[presence]);
  const absences = useAbsentPlayers(role==='gm' ? campaign.id : '',connectedPlayers);
  const [showOnlineRoster, setShowOnlineRoster] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [campMode,setCampMode]=useState<'short'|'long'|null>(null);
  const [showRestMenu, setShowRestMenu] = useState(false);
  const [showGrimoireMenu, setShowGrimoireMenu] = useState(false);

  const settingsRef = useRef<HTMLDivElement | null>(null);
  const restMenuRef = useRef<HTMLDivElement | null>(null);
  const onlineRef = useRef<HTMLDivElement | null>(null);
  const grimoireRef = useRef<HTMLDivElement | null>(null);

  const [remoteInput, setRemoteInput] = useState(serverUrl);
  const switching = useRef<AbortController | null>(null);
  const [connecting, setConnecting] = useState(false);
  useEffect(() => () => switching.current?.abort(), []);
  const closeNetwork = () => {
    switching.current?.abort();
    setShowNetworkModal(false);
  };
  const switchTable = async () => {
    if (switching.current) return;
    const target = remoteInput.trim() ? decodeRoomCode(remoteInput) : '';
    if (target === null) {
      await openAlertDialog('Confira o link ou o código enviado pelo mestre.', 'Convite inválido');
      return;
    }
    if (target === serverUrl) {
      setShowNetworkModal(false);
      return;
    }
    const request = new AbortController();
    switching.current = request;
    setConnecting(true);
    try {
      const accepted = await openConfirmDialog(
        hasGmPrivilege
          ? 'Você vai sair como mestre e entrar como jogador. Se for o único mestre, a sessão atual será encerrada.'
          : 'Você vai sair da mesa atual e entrar na outra com seu perfil de jogador.',
        'Trocar de mesa?', {confirmLabel:'Trocar de mesa'});
      if (!accepted || request.signal.aborted) return;
      await enterTableAsPlayer({targetServerUrl:target, playerName:myPlayerName, playerColor:myPlayerColor, signal:request.signal});
      if (!request.signal.aborted) setShowNetworkModal(false);
    } finally {
      switching.current = null;
      setConnecting(false);
    }
  };
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(() => soundEngine.getMuted());
  const [musicVol, setMusicVol] = useState(() => Math.round(soundEngine.getMusicVolume() * 100));
  const [sfxVol, setSfxVol] = useState(() => Math.round(soundEngine.getSfxVolume() * 100));

  useEffect(() => {
    if (!showSettingsMenu) return;
    setAudioMuted(soundEngine.getMuted());
    setMusicVol(Math.round(soundEngine.getMusicVolume() * 100));
    setSfxVol(Math.round(soundEngine.getSfxVolume() * 100));
  }, [showSettingsMenu]);

  const handleToggleQuickMute = () => {
    const next = !soundEngine.getMuted();
    soundEngine.setMuted(next);
    setAudioMuted(next);
  };
  const [uiFont, setUiFont] = useState<string>(() => {
    try {
      return localStorage.getItem('chronicles_ui_font') || 'philosopher';
    } catch {
      return 'philosopher';
    }
  });

  const applyUiFont = (fontId: string) => {
    setUiFont(fontId);
    document.documentElement.setAttribute('data-ui-font', fontId);
    try {
      localStorage.setItem('chronicles_ui_font', fontId);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!showSettingsMenu && !showRestMenu && !showOnlineRoster && !showGrimoireMenu) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (settingsRef.current && !settingsRef.current.contains(target)) {
        setShowSettingsMenu(false);
      }
      if (restMenuRef.current && !restMenuRef.current.contains(target)) {
        setShowRestMenu(false);
      }
      if (onlineRef.current && !onlineRef.current.contains(target)) {
        setShowOnlineRoster(false);
      }
      if (grimoireRef.current && !grimoireRef.current.contains(target)) {
        setShowGrimoireMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettingsMenu(false);
        setShowRestMenu(false);
        setShowOnlineRoster(false);
        setShowGrimoireMenu(false);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showSettingsMenu, showRestMenu, showOnlineRoster, showGrimoireMenu]);

  const toggleModal = (modal: ActiveModalType) => {
    if (modal === 'sheet' && role === 'gm' && targetTokenId) {
      const activeMap =
        campaign.maps.find((m) => m.id === campaign.activeMapId) || campaign.maps[0];
      const tok = activeMap?.tokens.find((t) => t.id === targetTokenId);
      if (tok?.type === 'monster' && tok.referenceId) {
        setActiveModal(null);
        openEntitySheet({ kind: 'monster', id: tok.referenceId, tokenId:tok.id });
        return;
      }
      if (tok?.type === 'npc' && tok.referenceId) {
        setActiveModal(null);
        openEntitySheet({ kind: 'npc', id: tok.referenceId, tokenId:tok.id });
        return;
      }
      if (tok?.type === 'character' && tok.referenceId) {
        setActiveCharacterId(tok.referenceId);
      }
    }
    setActiveModal(activeModal === modal ? null : modal);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(campaign, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        await importCampaign(parsed);
      } catch {
        openAlertDialog('Erro ao importar arquivo JSON da campanha.', 'Erro de Importação');
      }
    };
    reader.onerror=()=>void openAlertDialog('Não foi possível ler o arquivo selecionado.','Importar campanha');
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyValue = async (val: string, key: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      await openAlertDialog('Copie este convite manualmente.\n' + val, 'Não foi possível copiar');
      return;
    }
    setCopiedKey(key);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const visibleGrimoireItems = volumes.filter(v => !v.gmOnly || role === 'gm').map(v => ({
    ...v, icon: <v.Icon size={16} />, desc: v.id === 'soundboard' && activeAmbientName ? 'Tocando: ' + activeAmbientName : v.desc,
  }));
  const activeGrimoireItem = visibleGrimoireItems.find((item) => item.id === activeModal);

  const currentColor =
    role === 'player' ? myCharacter?.playerColor || myPlayerColor : myPlayerColor || '#d4ad5c';

  return (
    <>
      <header
        className="table-masthead fixed top-0 inset-x-0 h-[44px] px-3 flex items-center justify-between gap-2 z-35 select-none bg-[#0c0e15]/94 backdrop-blur-[8px] border-b"
        style={{
          borderColor: 'rgba(184, 145, 70, 0.28)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.72)',
        }}
      >
        {/* Left: Lobby chevron + Brand + Clean 2-Item Nav ("Ficha" + "Grimório" dropdown) */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setInLobby(true)}
            className="rpg-btn-ghost w-7 h-7 rounded flex items-center justify-center cursor-pointer shrink-0"
            title="Voltar ao Lobby de Campanhas"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 shrink-0 pr-2.5 border-r" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="w-6 h-6 rounded rpg-socket flex items-center justify-center text-[#d4ad5c]">
              <Swords className="w-3.5 h-3.5" />
            </div>
            <div className="campaign-nameplate hidden sm:flex flex-col leading-none" title={campaign.name}>
              <span className="font-chronicle font-bold text-[10px] tracking-[0.2em] chronicle-gold-text">
                CHRONICLES
              </span>
              <span className="campaign-title truncate max-w-[155px] mt-0.5">
                {campaign.name}
              </span>
            </div>
          </div>

          {/* Lean Navigation: Direct "Ficha" + "Grimório" Dropdown */}
          <nav aria-label="Campanha" className="flex items-center gap-1 shrink-0">
            <button type="button" className="v-open" title="Vigília · Buscar na mesa (Ctrl+K)" aria-label="Abrir Vigília"
              onClick={()=>{setShowGrimoireMenu(false); window.dispatchEvent(new Event('vigilia:open'));}}>
              <Compass size={17}/><span>Vigília</span><kbd>Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGrimoireMenu(false);
                toggleModal('sheet');
              }}
              className={`relative h-[44px] px-3 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide transition cursor-pointer shrink-0 ${
                activeModal === 'sheet'
                  ? 'text-[#f0d89d] bg-[#d4ad5c]/10'
                  : 'text-[#c7bda9] hover:text-[#f3ece0] hover:bg-white/[0.04]'
              }`}
              title="Abrir Ficha do Personagem (C)"
            >
              <User className={`w-3.5 h-3.5 ${activeModal === 'sheet' ? 'text-[#d4ad5c]' : 'opacity-80'}`} />
              <span>Ficha</span>
              {activeModal === 'sheet' && (
                <span className="absolute bottom-0 inset-x-2 h-[2px] bg-[#d4ad5c]" />
              )}
            </button>

            <div ref={grimoireRef} className="relative">
              <button
                type="button"
                onClick={() => setShowGrimoireMenu((v) => !v)}
                className={`relative h-[44px] px-3 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide transition cursor-pointer shrink-0 ${
                  showGrimoireMenu || activeGrimoireItem
                    ? 'text-[#f0d89d] bg-[#d4ad5c]/10'
                    : 'text-[#c7bda9] hover:text-[#f3ece0] hover:bg-white/[0.04]'
                }`}
                aria-expanded={showGrimoireMenu}
                title="Abrir Grimório (Regras, NPCs, Missões, Diário, Som...)"
              >
                <BookOpen
                  className={`w-3.5 h-3.5 ${
                    showGrimoireMenu || activeGrimoireItem ? 'text-[#d4ad5c]' : 'opacity-80'
                  }`}
                />
                <span>{activeGrimoireItem ? activeGrimoireItem.label.split(' ')[0] : 'Grimório'}</span>
                {activeAmbientName && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#3ea66b]"
                    title={`Tocando: ${activeAmbientName}`}
                  />
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-75 transition-transform duration-150 ${
                    showGrimoireMenu ? 'rotate-180 text-[#d4ad5c]' : ''
                  }`}
                />
                {activeGrimoireItem && (
                  <span className="absolute bottom-0 inset-x-2 h-[2px] bg-[#d4ad5c]" />
                )}
              </button>

              {showGrimoireMenu && (
                <div className="grimoire-index absolute left-0 top-full mt-2 w-64 rpg-glass-panel rounded-lg p-1.5 z-50 animate-popover space-y-0.5">
                  <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8f8574]">
                    Grimório da Campanha
                  </div>
                  {visibleGrimoireItems.map((item) => {
                    const isOpen = activeModal === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setShowGrimoireMenu(false);
                          toggleModal(item.id);
                        }}
                        className={`w-full px-2.5 py-2 rounded-md text-left flex items-center gap-2.5 transition cursor-pointer ${
                          isOpen
                            ? 'bg-[#d4ad5c]/15 border border-[#d4ad5c]/45 text-[#f2dba4]'
                            : 'border border-transparent hover:bg-white/[0.05] text-[#e5ddd0]'
                        }`}
                      >
                        <span
                          className={`shrink-0 ${
                            isOpen ? 'text-[#d4ad5c]' : 'text-[#a69b88]'
                          }`}
                        >
                          {item.icon}
                        </span>
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="text-xs font-semibold flex items-center gap-1.5">
                            <span className="truncate">{item.label}</span>
                            {item.id === 'soundboard' && activeAmbientName && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#3ea66b] shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] text-[#8f8574] truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {campaign.skillChallenges?.some(c => c.status === 'active') && !activeModal && <button className="rpg-btn-ghost px-2 text-xs" onClick={() => setActiveModal('quests')} title="Abrir o desafio de perícia em andamento">
              <Users size={15}/> Desafio em andamento
            </button>}
          </nav>
        </div>

        {/* Right: Lean Tactical Controls + Settings Cog */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Active Character Selector (GM) or Player Hero Badge */}
          {role === 'gm' ? (
            campaign.characters.length > 0 && (
              <div
                className="hidden xl:flex items-center relative h-7 rounded-md bg-[#0a0c12] border border-[#ceac66]/25 hover:border-[#ceac66]/45 focus-within:border-[#d4ad5c] shadow-[inset_0_2px_5px_rgba(0,0,0,0.62)] transition"
                title="Personagem ativo para atalhos da Ficha"
              >
                <select
                  value={activeCharacterId}
                  onChange={(e) => setActiveCharacterId(e.target.value)}
                  className="appearance-none bg-transparent border-0 pl-2.5 pr-6 py-0 h-full text-[11px] font-medium leading-none text-[#ece4d5] outline-none cursor-pointer max-w-[152px] truncate"
                >
                  {campaign.characters.map((ch) => (
                    <option key={ch.id} value={ch.id} className="bg-[#11131b] text-[#ece4d5]">
                      {ch.name} (Nv {ch.level})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#c7bda9] absolute right-1.5 pointer-events-none" />
              </div>
            )
          ) : (
            myCharacter && (
              <button
                type="button"
                onClick={() => toggleModal('sheet')}
                className="hidden md:flex items-center gap-1.5 h-7 px-2.5 rounded rpg-card text-[11px] font-display font-semibold text-[#ece4d5] cursor-pointer"
                title="Abrir Ficha (C)"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: currentColor }}
                />
                <span className="truncate max-w-[120px]">{myCharacter.name}</span>
              </button>
            )
          )}

          {/* Role Indicator + GM Player-View Toggle */}
          <div className="flex items-center gap-1">
            <div
              className={`h-7 px-2 rounded text-[11px] font-display font-bold flex items-center gap-1.5 border ${
                role === 'gm'
                  ? 'bg-[#251114] border-[#9e2427]/60 text-[#e8c683]'
                  : 'bg-[#151822] border-[#b89146]/35 text-[#d6c9b2]'
              }`}
            >
              {role === 'gm' ? (
                <Crown className="w-3.5 h-3.5 text-[#d4ad5c]" />
              ) : (
                <User className="w-3.5 h-3.5 text-[#a69b88]" />
              )}
              <span className="hidden lg:inline">{role === 'gm' ? 'Mestre' : 'Jogador'}</span>
            </div>

            {hasGmPrivilege && (
              <button
                type="button"
                onClick={() => setRole(role === 'gm' ? 'player' : 'gm')}
                className={`h-7 px-2 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer transition border ${
                  role === 'player'
                    ? 'bg-[#1c2838] border-[#4a90d9]/60 text-[#c9e1f8]'
                    : 'rpg-btn-ghost'
                }`}
                title={
                  role === 'gm'
                    ? 'Simular visão de Jogador na mesa'
                    : 'Voltar para o modo Mestre'
                }
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">
                  {role === 'gm' ? 'Ver Jogador' : 'Voltar Mestre'}
                </span>
              </button>
            )}
          </div>

          <div className="w-px h-4 bg-[#b89146]/20 mx-0.5 hidden sm:block" />

          {/* GM Quick Party Rest */}
          {role === 'gm' && campaign.characters.length > 0 && (
            <div ref={restMenuRef} className="relative">
              {campMode&&<CampRest initial={campMode} close={()=>setCampMode(null)}/>}
              <button
                type="button"
                onClick={() => setShowRestMenu((v) => !v)}
                className={`h-7 px-2 rounded text-[11px] font-display font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  showRestMenu
                    ? 'rpg-btn-primary'
                    : 'rpg-btn-ghost'
                }`}
                title="Conceder Descanso Curto ou Longo para o grupo"
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Descanso</span>
              </button>

              {showRestMenu && (
                <div className="absolute right-0 top-full mt-2 w-64 rpg-glass-panel rounded-lg p-2 z-50 animate-popover space-y-1.5">
                  <div className="text-[10px] font-display font-bold uppercase tracking-[0.14em] text-[#a69b88] px-2 pt-0.5">
                    Descanso em Grupo
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowRestMenu(false);
                      setCampMode('short');
                    }}
                    className="w-full px-2.5 py-2 rounded text-left rpg-card hover:border-[#d4ad5c]/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Sun className="w-4 h-4 text-[#d4ad5c] shrink-0" />
                    <div className="leading-tight">
                      <div className="text-xs font-display font-bold text-[#ece4d5]">
                        Descanso Curto
                      </div>
                      <div className="text-[10px] text-[#a69b88] mt-0.5">
                        Dado de Vida + 1/3 recurso + cargas curtas
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowRestMenu(false);
                      setCampMode('long');
                    }}
                    className="w-full px-2.5 py-2 rounded text-left rpg-card hover:border-[#4a90d9]/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Moon className="w-4 h-4 text-[#6ba3dc] shrink-0" />
                    <div className="leading-tight">
                      <div className="text-xs font-display font-bold text-[#ece4d5]">
                        Descanso Longo
                      </div>
                      <div className="text-[10px] text-[#a69b88] mt-0.5">
                        100% PV/PM + todas as cargas + zera fadiga
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* GM Quick Undo */}
          {role === 'gm' && (
            <button
              type="button"
              onClick={undoLastAction}
              disabled={!canUndo}
              className="rpg-btn-ghost w-7 h-7 rounded flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              title={`Desfazer última ação do Mestre (Ctrl+Z)${undoCount > 0 ? ` — ${undoCount} no histórico` : ''}`}
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Quick Mute / Unmute Button (Works for BOTH Players and GM without stopping ambient music!) */}
          <button
            type="button"
            onClick={handleToggleQuickMute}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer transition border ${
              audioMuted
                ? 'bg-[#2d1012] border-[#9e2427]/65 text-[#f09a9d]'
                : 'rpg-btn-ghost border-transparent text-[#d4ad5c]'
            }`}
            title={
              audioMuted
                ? 'Som desativado — clique para reativar música e efeitos'
                : 'Silenciar temporariamente (música volta de onde parou ao reativar)'
            }
          >
            {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {/* Anchored Online Roster Popover */}
          <div ref={onlineRef} className="relative">
            <button
              type="button"
              onClick={() => setShowOnlineRoster((v) => !v)}
              className={`h-7 px-2 rounded text-[11px] font-mono-dice font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                showOnlineRoster ? 'rpg-btn-primary' : 'rpg-btn-ghost'
              }`}
              aria-expanded={showOnlineRoster}
              title={absences.away.length ? 'Fora da mesa · ' + absences.away.map(a=>a.player.playerName).join(', ') : 'Jogadores conectados na sala'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-[#3ea66b]' : 'bg-[#d4ad5c]'
                }`}
              />
              <span>{connectedPlayers.length || connectedClients}</span>
              {absences.away.length>0 && <span className="v-away-count">−{absences.away.length}</span>}
            </button>

            {showOnlineRoster && (
              <div className="max-h-[calc(100dvh-64px)] overflow-y-auto absolute right-0 top-full mt-2 w-72 max-h-[85vh] overflow-y-auto rpg-glass-panel rounded-lg p-3 z-50 animate-popover space-y-2.5 text-xs">
                <div
                  className="flex items-center justify-between pb-2 border-b"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-[#d4ad5c]" />
                    <span className="font-display font-bold text-[11px] uppercase tracking-[0.12em] text-[#ece4d5]">
                      Conectados ({connectedPlayers.length || connectedClients})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOnlineRoster(false)}
                    className="text-[#a69b88] hover:text-[#ece4d5] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {absences.away.length>0 && <AbsentPlayers {...absences}/>}
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {connectedPlayers.length === 0 ? (
                    <div className="text-[11px] font-lore italic text-[#a69b88] py-3 text-center">
                      Sessão local ativa ({connectedClients} na sala).
                    </div>
                  ) : (
                    connectedPlayers.map((plr) => (
                      <div
                        key={plr.socketId}
                        onClick={() => {
                          if (role === 'gm' && plr.characterId) {
                            setActiveCharacterId(plr.characterId);
                          }
                        }}
                        className={`rpg-card rounded px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 ${
                          role === 'gm' && plr.characterId ? 'cursor-pointer' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                            style={{ backgroundColor: plr.playerColor }}
                          />
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs text-[#ece4d5] truncate">
                              {plr.playerName}
                            </div>
                            <div className="text-[10px] text-[#a69b88] truncate">
                              {plr.role === 'gm'
                                ? 'Mestre da Mesa'
                                : plr.characterName
                                  ? plr.characterName
                                  : 'Criando Personagem...'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-display font-semibold uppercase tracking-wider shrink-0 border ${
                            plr.role === 'gm'
                              ? 'bg-[#241c10] border-[#b89146]/50 text-[#e8c683]'
                              : 'bg-[#102219] border-[#2f8556]/45 text-[#86d9a8]'
                          }`}
                        >
                          {plr.role === 'gm' ? 'Mestre' : 'Online'}
                        </span>
                        {role === 'gm' && plr.role === 'player' && (
                          <div className="w-full flex items-center gap-2 pt-1 border-t border-[#b89146]/20" onClick={e => e.stopPropagation()}>
                            <select aria-label={`Personagem de ${plr.playerName}`} className="min-w-0 flex-1 bg-[#17151a] py-1 text-xs text-[#e2d4bd]"
                              value={campaign.characters.find(c => c.ownerPlayerId === plr.playerId)?.id || ''}
                              onChange={e => void runGmCommand({ kind: 'assign', socketId: plr.socketId, characterId: e.target.value })}>
                              <option value="" disabled>Escolher personagem</option>
                              {campaign.characters.filter(c => !c.ownerPlayerId || c.ownerPlayerId === plr.playerId).map(c =>
                                <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <button type="button" className="px-1 text-[#e4a39a] hover:underline" onClick={async () => {
                              if (await openConfirmDialog(`Expulsar ${plr.playerName} da sala? A ficha fica salva e o jogador pode entrar novamente.`, 'Expulsar jogador', { confirmLabel: 'Expulsar' }))
                                await runGmCommand({ kind: 'kick', socketId: plr.socketId });
                            }}>Expulsar</button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Invite / Connection Button */}
          <button
            type="button"
            onClick={() => {
              setRemoteInput(serverUrl);
              setShowNetworkModal(true);
            }}
            className="h-7 px-2.5 rounded rpg-card hover:border-[#d4ad5c]/60 text-[11px] font-display font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Convidar Jogadores / Link da Sala"
          >
            {isConnected ? (
              <Wifi className="w-3.5 h-3.5 text-[#3ea66b]" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-[#d4ad5c]" />
            )}
            <span className="hidden md:inline">Convidar</span>
          </button>

          {/* Settings / Utilities Popover */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              onClick={() => setShowSettingsMenu((v) => !v)}
              className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer transition ${
                showSettingsMenu ? 'rpg-btn-primary' : 'rpg-btn-ghost'
              }`}
              aria-expanded={showSettingsMenu}
              title="Configurações, Cor, Backup JSON e Atalhos"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            {showSettingsMenu && (
              <div data-settings-menu="true" className="absolute right-0 top-full mt-2 w-72 rpg-glass-panel rounded-lg p-3 z-50 animate-popover space-y-3 text-xs">
                <button type="button" className="rpg-btn w-full justify-start" onClick={() => {
                  setShowSettingsMenu(false);
                  setActiveModal('notes-archive');
                }}><BookOpen size={15}/> Anotações antigas</button>
                <button type="button" className="rpg-btn w-full justify-start" onClick={()=>{
                  setShowSettingsMenu(false);
                  window.dispatchEvent(new Event('chronicles:records'));
                }}><Database size={15}/> Registro e análise</button>
                {/* Player Color */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-[0.14em] text-[#a69b88]">
                    <Palette className="w-3 h-3 text-[#d4ad5c]" />
                    <span>Sua Cor na Mesa</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PLAYER_COLOR_PALETTE.map((col) => (
                      <button
                        key={col}
                        type="button"
                        aria-label={`Cor do marcador ${col}`}
                        aria-pressed={currentColor.toLowerCase() === col.toLowerCase()}
                        onClick={() => setMyPlayerColor(col)}
                        className={`w-5 h-5 rounded-full cursor-pointer transition border ${
                          currentColor.toLowerCase() === col.toLowerCase()
                            ? 'border-white scale-110 ring-1 ring-[#d4ad5c]'
                            : 'border-white/30 hover:scale-105'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                    <input
                      type="color"
                      value={currentColor}
                      onChange={(e) => setMyPlayerColor(e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                      title="Cor personalizada"
                    />
                  </div>
                </div>

                <div className="h-px bg-[#b89146]/18" />

                <FontSpecimen selected={uiFont} apply={applyUiFont}/>

                <div className="h-px bg-[#b89146]/18" />

                {/* Individual Audio Mixer (Music & SFX Volume + Mute for Players & GM) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-[0.14em] text-[#a69b88]">
                      {audioMuted ? (
                        <VolumeX className="w-3 h-3 text-[#e07a7d]" />
                      ) : (
                        <Volume2 className="w-3 h-3 text-[#d4ad5c]" />
                      )}
                      <span>Volume Pessoal</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleQuickMute}
                      className={`px-2 py-0.5 rounded text-[10px] font-display font-semibold cursor-pointer border ${
                        audioMuted
                          ? 'bg-[#2d1012] border-[#9e2427]/65 text-[#f0a5a8]'
                          : 'rpg-card text-[#d4ad5c]'
                      }`}
                    >
                      {audioMuted ? 'Reativar Som' : 'Silenciar'}
                    </button>
                  </div>
                  <label className="block space-y-0.5">
                    <div className="flex items-center justify-between text-[11px] text-[#c7beae]">
                      <span>Música / Ambiente</span>
                      <span className="font-mono-dice text-[10px] text-[#d4ad5c]">{musicVol}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={musicVol}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setMusicVol(v);
                        soundEngine.setMusicVolume(v / 100);
                        if (v > 0 && soundEngine.getMuted()) {
                          soundEngine.setMuted(false);
                          setAudioMuted(false);
                        }
                      }}
                      className="w-full accent-[#d4ad5c] cursor-pointer"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <div className="flex items-center justify-between text-[11px] text-[#c7beae]">
                      <span>Efeitos Sonoros (SFX)</span>
                      <span className="font-mono-dice text-[10px] text-[#d4ad5c]">{sfxVol}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sfxVol}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setSfxVol(v);
                        soundEngine.setSfxVolume(v / 100);
                      }}
                      className="w-full accent-[#d4ad5c] cursor-pointer"
                    />
                  </label>
                </div>

                {role === 'gm' && (
                  <>
                    <div className="h-px bg-[#b89146]/18" />

                    {/* Campaign Backup Actions (GM Only) */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-display font-bold uppercase tracking-[0.14em] text-[#a69b88] mb-1.5">
                        Campanha &amp; Backup
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleExportJson();
                          setShowSettingsMenu(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded rpg-btn-ghost flex items-center gap-2 text-xs cursor-pointer text-left"
                      >
                        <Download className="w-3.5 h-3.5 text-[#d4ad5c]" />
                        <span>Exportar Campanha (JSON)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          fileInputRef.current?.click();
                          setShowSettingsMenu(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded rpg-btn-ghost flex items-center gap-2 text-xs cursor-pointer text-left"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#d4ad5c]" />
                        <span>Importar cópia (JSON)</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setShowSettingsMenu(false);
                          if (
                            await openConfirmDialog(
                              'Abrir uma nova campanha com o conteúdo inicial? A campanha atual continuará salva na lista do mestre.',
                              'Abrir campanha inicial'
                            )
                          ) {
                            resetCampaign();
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded hover:bg-[#3a1215] border border-transparent hover:border-[#9e2427]/50 text-[#e07a7d] flex items-center gap-2 text-xs cursor-pointer text-left transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Abrir campanha inicial</span>
                      </button>
                    </div>
                  </>
                )}

                <div className="h-px bg-[#b89146]/18" />

                {/* Keyboard Shortcuts Reference */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-[0.14em] text-[#a69b88]">
                    <Keyboard className="w-3 h-3 text-[#d4ad5c]" />
                    <span>Atalhos de Teclado</span>
                  </div>
                  <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[11px] text-[#a69b88]">
                    <div className="flex items-center justify-between">
                      <span>Ficha</span>
                      <kbd className="rpg-kbd">C</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Crônica</span>
                      <kbd className="rpg-kbd">Tab</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Ações</span>
                      <kbd className="rpg-kbd">1–9</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Turno</span>
                      <kbd className="rpg-kbd">Espaço</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Fechar</span>
                      <kbd className="rpg-kbd">Esc</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Desfazer</span>
                      <kbd className="rpg-kbd">Ctrl+Z</kbd>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </header>

      {/* Network / Room Invite Modal (Unified Grimoire Shell) */}
      {showNetworkModal && (
        <GrimoireModal
          title="Convidar Jogadores"
          subtitle="Link público pela internet ou código local / VPN"
          icon={<Globe className="w-4 h-4" />}
          onClose={closeNetwork}
          size="md"
          bodyClassName="p-4 space-y-3.5 text-xs"
        >
          {/* Public Tunnel & Host LAN/VPN Codes (GM Host Only) */}
          {hasGmPrivilege && (
            <>
              <div className="rpg-card rounded-md p-3.5 space-y-2.5 border-[#b89146]/40">
                <div>
                  <div className="font-display font-bold text-xs uppercase tracking-wider text-[#e8c683] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Link Direto pela Internet (Sem VPN)</span>
                  </div>
                  <p className="text-[11px] text-[#a69b88] mt-1">
                    Seus jogadores entram direto pelo navegador ou colam o link no Lobby.
                  </p>
                </div>

                {publicTunnel.status === 'active' && publicTunnel.url ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#0c1c14] border border-[#2f8556]/55">
                      <span className="font-mono-dice font-semibold text-xs text-[#9ae2b8] truncate select-all">
                        {publicTunnel.url}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue(publicTunnel.url, 'tunnel-url')}
                        className="rpg-btn-primary px-2.5 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedKey === 'tunnel-url' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-[#86d9a8]">Túnel ativo — compartilhe com a mesa.</span>
                      <button
                        type="button"
                        onClick={stopPublicTunnel}
                        className="px-2 py-1 rounded bg-[#2d1012] border border-[#9e2427]/55 text-[#f0a5a8] hover:bg-[#3f1518] cursor-pointer shrink-0"
                      >
                        Encerrar Link
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {publicTunnel.status === 'error' && publicTunnel.error && (
                      <div className="px-2.5 py-1.5 rounded bg-[#2d1012] border border-[#9e2427]/60 text-[#f2b3b5] text-[11px]">
                        {publicTunnel.error}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={startPublicTunnel}
                      disabled={publicTunnel.status === 'starting'}
                      className="w-full rpg-btn-primary px-3 py-2 rounded text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>
                        {publicTunnel.status === 'starting'
                          ? 'Abrindo link público...'
                          : 'Gerar Link Público da Mesa'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Local / VPN Codes */}
              <div className="rpg-card rounded-md p-3.5 space-y-2">
                <div className="font-display font-bold text-xs uppercase tracking-wider text-[#d4ad5c]">
                  Códigos Locais / VPN (Wi-Fi ou Radmin)
                </div>
                <div className="space-y-1.5">
                  {networkAddresses.map((addr) => (
                    <div
                      key={addr.url}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded rpg-well"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#a69b88] truncate">
                          {addr.name} • {addr.url}
                        </div>
                        <div className="font-mono-dice font-bold text-sm text-[#e8c683]">
                          {addr.roomCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue(addr.roomCode, addr.roomCode)}
                        className="rpg-btn-primary px-2.5 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedKey === addr.roomCode ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Manual Connect */}
          <div className="rpg-card rounded-md p-3.5 space-y-2">
            <div className="font-display font-bold text-xs uppercase tracking-wider text-[#ece4d5]">
              Conectar a Outro Mestre Manualmente
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={remoteInput}
                onChange={(e) => setRemoteInput(e.target.value)}
                placeholder="Link ou código RUNA (vazio = local)" disabled={connecting}
                className="rpg-input flex-1 font-mono-dice"
              />
              <button
                type="button"
                onClick={switchTable} disabled={connecting}
                className="rpg-btn-primary px-3 py-1.5 rounded text-xs cursor-pointer"
              >
                {connecting ? 'Verificando…' : 'Conectar'}
              </button>
            </div>
          </div>
        </GrimoireModal>
      )}
    </>
  );
};
