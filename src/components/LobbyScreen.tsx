import { RoomDirectory, type DiscoveredRoom } from './lobby/RoomDirectory';
import { LegacyLibrary } from './lobby/LegacyLibrary';
import { CampaignLibrary } from './lobby/CampaignLibrary';
import { TABLE_VERSION } from '../shared/version';
import { soundEngine } from '../utils/soundEngine';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Globe,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { openAlertDialog, openConfirmDialog } from '../services/dialogs';
import { triggerHeroJsonDownload } from '../services/heroVaultStorage';
import {
  decodeRoomCode,
  parseHeroPayloadFromJson,
  pickRandomPlayerColor,
  PLAYER_COLOR_PALETTE,
} from '../shared/rulesEngine';
import { FileUploadButton } from './FileUploadButton';
import { OrnateDivider, OrnateFrame } from './OrnateFrame';
import { TokenPortrait } from './TokenPortrait';

import './lobby/lobby.css';
import { TitleScreen, type TitleScene } from './lobby/TitleScreen';

const TITLE_SCENES: TitleScene[] = [
  { src: '/title-bg/rei-oco.jpg', label: 'A Vigília do Rei Oco', motif: 'crown', objectPosition: '82% center' },
  { src: '/title-bg/scene-2.jpg', label: 'Vila das Cascatas', motif: 'moon', pixelArt: true, objectPosition: '57% center' },
  { src: '/title-bg/scene-3.jpg', label: 'Bosque Ancestral', motif: 'tree', objectPosition: '60% center' },
  { src: '/title-bg/abadia.jpg', label: 'Abadia das Marés', motif: 'moon', objectPosition: '76% center' },
  { src: '/title-bg/forja.jpg', label: 'A Forja da Coroa', motif: 'crown', objectPosition: '72% center' },
  { src: '/title-bg/procissao.jpg', label: 'Procissão do Último Dragão', motif: 'tree', objectPosition: '76% center' },
  { src: '/title-bg/observatorio.jpg', label: 'Observatório do Eclipse', motif: 'moon', objectPosition: '75% center' },
];

// One draw per application opening, including when the lobby remounts after a session.
const openingScene = Math.floor(Math.random() * TITLE_SCENES.length);



export const LobbyScreen: React.FC = () => {
  const {
    campaign,
    savedCampaigns,
    refreshSavedCampaigns,
    savedHeroes,
    refreshSavedHeroes,
    saveCharacterToVault,
    deleteSavedHero,
    importSavedHeroIntoCampaign,
    isRemoteTunnelSession,
    createNewCampaign,
    loadSavedCampaign,
    deleteSavedCampaign,
    enterTableAsPlayer,
    myPlayerName,
    myPlayerColor,
    resolveAssetUrl,
  } = useCampaignFields(
    'campaign', 'savedCampaigns', 'refreshSavedCampaigns', 'savedHeroes', 'refreshSavedHeroes',
    'saveCharacterToVault', 'deleteSavedHero', 'importSavedHeroIntoCampaign',
    'isRemoteTunnelSession', 'createNewCampaign', 'loadSavedCampaign', 'deleteSavedCampaign',
    'enterTableAsPlayer', 'myPlayerName', 'myPlayerColor', 'resolveAssetUrl'
  );

  // Top-level screen flow: 'title' -> 'player' or 'gm'
  const [screen, setScreen] = useState<'title' | 'player' | 'gm'>('title');
  const [sceneIndex, setSceneIndex] = useState(openingScene);
  const currentScene = TITLE_SCENES[sceneIndex];
  const cycleScene = (direction: number) => {
    const next = (sceneIndex + TITLE_SCENES.length + direction) % TITLE_SCENES.length;
    setSceneIndex(next);
    soundEngine.playSfxPreset('lobby-page');
  };
  const [gmTab, setGmTab] = useState<'continue' | 'create' | 'heroes' | 'legacy'>('continue');
  const heroUploadRef = useRef<HTMLInputElement | null>(null);
  const [heroVaultToast, setHeroVaultToast] = useState<string | null>(null);

  // Create Campaign State (GM)
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newGmName, setNewGmName] = useState('Mestre');
  const [newCoverUrl, setNewCoverUrl] = useState('');
  const [attrBudget, setAttrBudget] = useState(15);
  const [maxSkills, setMaxSkills] = useState(4);
  const [creating, setCreating] = useState(false);
  const [loadingCampaignId, setLoadingCampaignId] = useState<string | null>(null);

  // Join Campaign State (Player)
  const [playerNameInput, setPlayerNameInput] = useState(myPlayerName || '');
  const [playerColorInput, setPlayerColorInput] = useState(myPlayerColor);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [rooms, setRooms] = useState<DiscoveredRoom[]>([]);
  const [scanFailed, setScanFailed] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const invitation = useRef<AbortController | null>(null);
  useEffect(() => () => invitation.current?.abort(), []);
  const cancelInvitation = () => {
    invitation.current?.abort();
    invitation.current = null;
    setJoining(false);
    setJoinError('');
  };

  const scan = useRef<AbortController | null>(null);
  useEffect(() => () => scan.current?.abort(), []);
  const scanRooms = useCallback(async () => {
    scan.current?.abort();
    const request = new AbortController();
    scan.current = request;
    setScanning(true);
    setScanFailed(false);
    try {
      const res = await fetch('/api/discover-rooms', {signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)])});
      if (!res.ok) throw new Error('discovery');
      const data = (await res.json()) as { rooms: DiscoveredRoom[] };
      if (!request.signal.aborted) setRooms(data.rooms || []);
    } catch {
      if (!request.signal.aborted) { setRooms([]); setScanFailed(true); }
    } finally {
      if (scan.current === request) setScanning(false);
    }
  }, []);

  useEffect(() => {
    refreshSavedCampaigns();
    refreshSavedHeroes();
    scanRooms();
  }, [refreshSavedCampaigns, refreshSavedHeroes, scanRooms]);

  const handleImportHeroFileToVault = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const hero = parseHeroPayloadFromJson(parsed, campaign);
        if (!hero) {
          openAlertDialog('Arquivo de herói inválido. Selecione um .hero.json exportado pelo CHRONICLES.', 'Arquivo Inválido');
          return;
        }
        if(!await saveCharacterToVault(hero))return;
        setHeroVaultToast(`${hero.name} salvo no Cofre de Heróis!`);
        window.setTimeout(() => setHeroVaultToast(null), 3000);
      } catch {
        openAlertDialog('Não foi possível ler este arquivo de personagem.', 'Erro de Leitura');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createNewCampaign({
        name: newName.trim(),
        description: newDesc.trim(),
        coverUrl: newCoverUrl,
        gmName: newGmName.trim() || 'Mestre',
        attributePointBudget: attrBudget,
        maxTrainedSkills: maxSkills,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinUrl = async (targetUrl: string, listedSession?: string) => {
    setJoinError('');
    if (!playerNameInput.trim()) {
      setJoinError('Por favor, informe o seu nome antes de entrar na mesa.');
      return;
    }
    invitation.current?.abort();
    const request = new AbortController();
    invitation.current = request;
    setJoining(true);
    try {
      await enterTableAsPlayer({
        targetServerUrl: targetUrl,
        listedSession,
        playerName: playerNameInput.trim(),
        playerColor: playerColorInput,
        signal: request.signal,
      });
    } finally {
      if (invitation.current === request) {
        invitation.current = null;
        setJoining(false);
      }
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeRoomCode(roomCodeInput);
    if (!decoded) {
      setJoinError('Código ou endereço inválido. Peça o código da sala para o seu Mestre.');
      return;
    }
    await handleJoinUrl(decoded);
  };

  if (screen === 'title') {
    return <TitleScreen scene={currentScene} index={sceneIndex} count={TITLE_SCENES.length}
      invitation={isRemoteTunnelSession ? { name: campaign.name, gm: campaign.gmName || 'Mestre' } : undefined}
      onTurnPage={cycleScene}
      onMaster={() => { soundEngine.playSfxPreset('lobby-master'); setScreen('gm'); }}
      onPlayer={() => { soundEngine.playSfxPreset('lobby-player'); setScreen('player'); scanRooms(); }}
    />;
  }

  return (
    <div data-role={screen === 'gm' ? 'master' : 'player'} className="campaign-archive h-screen w-screen relative overflow-y-auto flex flex-col bg-[#14100e]">
      <div aria-hidden="true" className="archive-landscape" style={{ backgroundImage: `url(${currentScene.src})` }} />
      {/* Top Navigation Bar (Only shown on GM/Player subscreens so the Title artwork stays clean) */}
        <div className="relative z-10 flex items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={() => { soundEngine.playSfxPreset('lobby-page'); cancelInvitation(); setScreen('title'); }}
            className="rpg-glass-panel px-3.5 py-2 rounded text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer hover:border-[#d4ad5c]/65 transition"
          >
            <ArrowLeft className="w-4 h-4 lobby-accent" />
            <span>Voltar ao Início</span>
          </button>

          <div className="text-[10px] font-chronicle tracking-[0.22em] text-[#a69b88] select-none">
            CHRONICLES
          </div>
        </div>

      {/* =========================================================
          SCREEN 2: GM HUB (CONTINUE OR CREATE CAMPAIGN)
         ========================================================= */}
      {screen === 'gm' && (
        <div className="archive-master relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 pb-10 space-y-5 animate-ui-enter">
          <aside className="archive-desk">
          <div className="archive-title">
            <h2 className="font-chronicle font-bold text-3xl chronicle-gold-text">
              Santuário do Mestre
            </h2>
            <p className="font-lore text-lg" style={{ color: 'var(--text-secondary)' }}>
              Suas campanhas e seus heróis neste computador.
            </p>
          </div>

          <div className="archive-tabs">
            <button
              aria-pressed={gmTab === 'continue'}
              onClick={() => setGmTab('continue')}
              className={`px-5 py-2.5 rounded-md text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition ${
                gmTab === 'continue' ? 'rpg-btn-primary' : 'rpg-glass-panel opacity-75 hover:opacity-100'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Campanhas ({savedCampaigns.length})</span>
            </button>
            <button
              aria-pressed={gmTab === 'create'}
              onClick={() => setGmTab('create')}
              className={`px-5 py-2.5 rounded-md text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition ${
                gmTab === 'create' ? 'rpg-btn-primary' : 'rpg-glass-panel opacity-75 hover:opacity-100'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Criar Nova Campanha</span>
            </button>
            <button
              aria-pressed={gmTab === 'heroes'}
              onClick={() => setGmTab('heroes')}
              className={`px-5 py-2.5 rounded-md text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition ${
                gmTab === 'heroes' ? 'rpg-btn-primary' : 'rpg-glass-panel opacity-75 hover:opacity-100'
              }`}
            >
              <Swords className="w-4 h-4" />
              <span>Cofre de Heróis ({savedHeroes.length})</span>
            </button>
            {window.legacyLibrary&&<button data-legacy-tab type="button" aria-pressed={gmTab==='legacy'}
              onClick={()=>setGmTab('legacy')} className="px-5 py-2.5 rounded-md text-xs font-display font-bold flex items-center gap-2 cursor-pointer">
              <Download size={16}/>Trazer do Chronicles
            </button>}
          </div>

          </aside>

          {gmTab==='legacy'&&<LegacyLibrary refresh={refreshSavedCampaigns} open={loadSavedCampaign}/>}
          {gmTab === 'continue' && (
            <OrnateFrame className="rpg-glass-panel rounded-lg p-6 space-y-4">
              {savedCampaigns.length === 0 ? (
                <div className="rpg-well rounded p-8 text-center space-y-3">
                  <BookOpen className="w-8 h-8 mx-auto text-[#d4ad5c] opacity-60" />
                  <div className="font-display font-bold text-sm text-[#ece4d5]">
                    Nenhuma campanha salva ainda
                  </div>
                  <p className="font-lore italic text-sm text-[#a69b88]">
                    Forje sua primeira crônica para começar a mestrar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setGmTab('create')}
                    className="rpg-btn-primary px-5 py-2 rounded text-xs cursor-pointer"
                  >
                    Criar Nova Campanha
                  </button>
                </div>
              ) : (
              <CampaignLibrary campaigns={savedCampaigns} opening={loadingCampaignId}
                coverFor={camp => {
                  if (camp.coverUrl) return resolveAssetUrl(camp.coverUrl);
                  const hash = Array.from(camp.id).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
                  return TITLE_SCENES[hash % TITLE_SCENES.length].src;
                }}
                onOpen={async id => {
                  setLoadingCampaignId(id);
                  try { await loadSavedCampaign(id); } finally { setLoadingCampaignId(null); }
                }}
                onDelete={async camp => {
                  if (await openConfirmDialog(`Excluir a campanha "${camp.name}"?`, 'Excluir Campanha')) deleteSavedCampaign(camp.id);
                }}
              />
              )}
            </OrnateFrame>
          )}

          {gmTab === 'create' && (
            <OrnateFrame className="rpg-glass-panel rounded-2xl p-6 max-w-4xl w-full mx-auto">
              <form onSubmit={handleCreateSubmit} className="space-y-5 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-5 space-y-2.5">
                    <label className="font-display font-bold block">Foto / Capa da Campanha</label>
                    <div
                      className="h-48 rounded-xl border flex flex-col items-center justify-center p-4 text-center bg-cover bg-center"
                      style={{
                        borderColor: 'var(--border-ornate)',
                        backgroundImage: newCoverUrl
                          ? `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.6)), url(${resolveAssetUrl(newCoverUrl)})`
                          : 'radial-gradient(circle, #2a2216, #0b0d14)',
                      }}
                    >
                      {!newCoverUrl && (
                        <span className="font-lore italic text-base text-amber-200/75">
                          Escolha uma arte do seu computador para estampar sua crônica
                        </span>
                      )}
                    </div>
                    <FileUploadButton
                      accept="image/*"
                      label="Escolher Foto do PC"
                      onUploaded={(url) => setNewCoverUrl(url)}
                      className="w-full justify-center"
                    />
                  </div>

                  <div className="md:col-span-7 space-y-3">
                    <div>
                      <label className="font-display font-bold block mb-1">Nome da Campanha *</label>
                      <input
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Ex: As Cinzas de Valdris"
                        className="rpg-input w-full text-sm font-display font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-display font-bold block mb-1">Seu Nome (Mestre)</label>
                      <input
                        value={newGmName}
                        onChange={(e) => setNewGmName(e.target.value)}
                        placeholder="Ex: Gabriel"
                        className="rpg-input w-full"
                      />
                    </div>
                    <div>
                      <label className="font-display font-bold block mb-1">Descrição / Sinopse</label>
                      <textarea
                        rows={3}
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Conte aos jogadores o clima e o objetivo inicial da aventura..."
                        className="rpg-input w-full"
                      />
                    </div>

                    {/* GM Character Creation Rules */}
                    <div className="rpg-card rounded-xl p-3.5 space-y-2.5">
                      <div className="font-display font-bold text-xs flex items-center gap-1.5" style={{ color: 'var(--accent-primary)' }}>
                        <Sparkles className="w-3.5 h-3.5" />
                        Regras de Criação de Personagem dos Jogadores
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block mb-1 font-semibold">
                            Pontos para Atributos (acima de 10)
                          </label>
                          <div className="flex items-center gap-1.5">
                            {[10, 12, 15, 20].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setAttrBudget(v)}
                                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                  attrBudget === v ? 'rpg-btn-primary' : 'rpg-card'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={attrBudget}
                              onChange={(e) => setAttrBudget(Math.max(0, Number(e.target.value)))}
                              className="rpg-input w-14 text-center py-1"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block mb-1 font-semibold">
                            Quantidade de Perícias por Herói
                          </label>
                          <div className="flex items-center gap-1.5">
                            {[2, 4, 6, 8].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setMaxSkills(v)}
                                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                  maxSkills === v ? 'rpg-btn-primary' : 'rpg-card'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={0}
                              max={22}
                              value={maxSkills}
                              onChange={(e) => setMaxSkills(Math.max(0, Number(e.target.value)))}
                              className="rpg-input w-14 text-center py-1"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <OrnateDivider />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={creating || !newName.trim()}
                    className="rpg-btn-crimson px-7 py-2.5 rounded-xl text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Shield className="w-4 h-4" />
                    <span>{creating ? 'Forjando Mundo...' : 'Criar Campanha & Abrir Mesa'}</span>
                  </button>
                </div>
              </form>
            </OrnateFrame>
          )}

          {gmTab === 'heroes' && (
            <OrnateFrame className="rpg-glass-panel rounded-lg p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-amber-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Cofre Permanente de Heróis (Sincronizado Desktop + Online)</span>
                  </h3>
                  <p className="font-lore text-sm opacity-80">
                    Todos os personagens salvos ficam guardados na pasta <code>server/data/characters/</code> e podem ser trazidos para qualquer campanha.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => heroUploadRef.current?.click()}
                    className="rpg-btn-primary px-3 py-1.5 rounded-md font-display font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar Ficha (.json)</span>
                  </button>
                  <input
                    ref={heroUploadRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportHeroFileToVault}
                    className="hidden"
                  />
                </div>
              </div>

              {heroVaultToast && (
                <div className="p-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 font-semibold">
                  {heroVaultToast}
                </div>
              )}

              {savedHeroes.length === 0 ? (
                <div className="rpg-card rounded-lg p-6 text-center opacity-75">
                  Nenhum herói salvo no Cofre ainda. Abra a Ficha de um personagem dentro da mesa e clique em &ldquo;Salvar Herói&rdquo;!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {savedHeroes.map((entry) => {
                    const ch = entry.character;
                    const cls =
                      campaign.compendium.classes.find((c) => c.id === ch.classId)?.name || 'Herói';
                    return (
                      <div
                        key={entry.id}
                        className="rpg-card rounded-lg p-3.5 flex flex-col justify-between gap-3 border hover:border-amber-400/60 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <TokenPortrait
                            name={ch.name}
                            imageUrl={ch.portraitUrl}
                            playerColor={ch.playerColor || '#f59e0b'}
                            frameStyle={ch.tokenFrameStyle || 'gold'}
                            sizePx={48}
                          />
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-amber-100 truncate">
                              {ch.name}
                            </div>
                            <div className="text-[11px] text-amber-300/85 truncate">
                              Nv {ch.level} • {cls} • {ch.playerName}
                            </div>
                            <div className="text-[10px] opacity-65 truncate">
                              Origem: {entry.originCampaignName || 'Cofre Local'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                          <button
                            type="button"
                            onClick={async () => {
                              const targetCampId =
                                savedCampaigns.find((c) => c.id === campaign.id)?.id ||
                                savedCampaigns[0]?.id;
                              if (!targetCampId) {
                                openAlertDialog(
                                  'Crie ou selecione uma campanha salva primeiro para receber este herói.',
                                  'Nenhuma Campanha Local'
                                );
                                return;
                              }
                              const ok = await loadSavedCampaign(targetCampId);
                              if (ok) importSavedHeroIntoCampaign(ch);
                            }}
                            className="rpg-btn-primary px-2.5 py-1 rounded text-[11px] font-display font-bold cursor-pointer"
                            title="Inserir na campanha ativa e abrir mesa"
                          >
                            Enviar p/ Mesa Ativa
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => triggerHeroJsonDownload(ch)}
                              className="rpg-card px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                              title="Baixar ficha .json"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (await openConfirmDialog(`Remover "${ch.name}" do Cofre de Heróis?`, 'Remover do Cofre')) {
                                  deleteSavedHero(entry.id);
                                }
                              }}
                              className="p-1 rounded bg-red-950/60 border border-red-500/40 text-red-200 hover:bg-red-900 cursor-pointer"
                              title="Excluir do Cofre"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OrnateFrame>
          )}
        </div>
      )}

      {/* =========================================================
          SCREEN 3: PLAYER JOIN (SIMPLE FOR LAYPEOPLE)
         ========================================================= */}
      {screen === 'player' && (
        <div className="archive-player relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 pb-10 space-y-5 animate-ui-enter">
          <aside className="archive-desk">
          <div className="archive-title">
            <h2 className="font-chronicle font-bold text-3xl text-[#bfd9ef]">
              Entrar na mesa
            </h2>
            <p className="font-lore text-lg" style={{ color: 'var(--text-secondary)' }}>
              Escolha uma mesa v{TABLE_VERSION} ou entre com o convite do mestre.
            </p>
          </div>

          </aside>
          <OrnateFrame className="rpg-glass-panel rounded-xl p-6 space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <label htmlFor="join-player-name" className="font-display font-bold block mb-1">Seu nome</label>
                <input
                  id="join-player-name"
                  value={playerNameInput}
                  maxLength={24}
                  onChange={(e) => setPlayerNameInput(e.target.value)}
                  placeholder="Ex: Lucas, Mariana..."
                  className="rpg-input w-full text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-display font-bold">
                    Cor do seu marcador
                  </label>
                  <button
                    type="button"
                    onClick={() => setPlayerColorInput(pickRandomPlayerColor())}
                    className="underline text-[11px] cursor-pointer"
                  >
                    Sortear
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {PLAYER_COLOR_PALETTE.map((col) => (
                    <button
                      key={col}
                      aria-label={`Cor ${col}`}
                      aria-pressed={playerColorInput === col}
                      type="button"
                      onClick={() => setPlayerColorInput(col)}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                        playerColorInput === col
                          ? 'scale-115 border-white ring-2 ring-amber-400'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                  <input
                    aria-label="Escolher outra cor"
                    type="color"
                    value={playerColorInput}
                    onChange={(e) => setPlayerColorInput(e.target.value)}
                    className="w-8 h-7 rounded cursor-pointer bg-transparent"
                  />
                </div>
              </div>
            </div>

            {joinError && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-950/60 border border-red-500/50 text-red-200">
                {joinError}
              </div>
            )}

            <form
              onSubmit={handleJoinByCode}
              className="join-invitation pt-3 border-t flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <label htmlFor="join-room-code" className="font-display font-bold shrink-0">Link ou código da mesa</label>
              <input
                id="join-room-code"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value)}
                placeholder="Cole o convite do mestre"
                className="rpg-input flex-1 font-mono-dice"
              />
              <button
                type="submit"
                className="rpg-btn-crimson px-4 py-2 rounded-lg font-semibold cursor-pointer"
              >
                Conectar
              </button>
            </form>

            {joining && (
              <div className="flex items-center justify-between gap-2">
                <span role="status">Conectando à mesa…</span>
                <button type="button" className="rpg-btn px-3 py-1" onClick={cancelInvitation}>Cancelar</button>
              </div>
            )}
            <RoomDirectory rooms={rooms} scanning={scanning} failed={scanFailed} refresh={scanRooms} join={handleJoinUrl}/>

            {/* Player Saved Hero Vault Strip */}
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display font-bold text-xs lobby-accent flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Meu cofre de heróis ({savedHeroes.length})</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => heroUploadRef.current?.click()}
                    className="rpg-card px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:border-amber-400/60"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Carregar Ficha (.json)</span>
                  </button>
                  <input
                    ref={heroUploadRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportHeroFileToVault}
                    className="hidden"
                  />
                </div>
              </div>

              {heroVaultToast && (
                <div className="p-2 rounded-md bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-[11px]">
                  {heroVaultToast}
                </div>
              )}

              {savedHeroes.length > 0 ? (
                <div className="join-vault grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {savedHeroes.map((entry) => (
                    <div
                      key={entry.id}
                      className="rpg-card rounded-md px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TokenPortrait
                          name={entry.character.name}
                          imageUrl={entry.character.portraitUrl}
                          playerColor={entry.character.playerColor || '#38bdf8'}
                          frameStyle={entry.character.tokenFrameStyle || 'gold'}
                          sizePx={34}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs text-amber-100 truncate">
                            {entry.character.name}
                          </div>
                          <div className="text-[10px] opacity-75 truncate">
                            Nv {entry.character.level} • {entry.originCampaignName || 'Salvo'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerHeroJsonDownload(entry.character)}
                        className="rpg-card p-1.5 rounded text-[10px] cursor-pointer shrink-0"
                        title="Baixar ficha (.json)" aria-label={`Baixar ficha de ${entry.character.name}`}
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] opacity-70">
                  Ao entrar na mesa, seus heróis criados serão salvos automaticamente no Cofre para usar no Desktop ou em futuras sessões online.
                </p>
              )}
            </div>
          </OrnateFrame>
        </div>
      )}
    </div>
  );
};
