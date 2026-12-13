import {
  RefreshCw, Star, Headphones, Pin, GripVertical, X, SlidersHorizontal, Radio,
  CloudRain,
  Coins,
  Compass,
  Crown,
  Dices,
  DoorOpen,
  Flame,
  FlaskConical,
  Footprints,
  Hand,
  Heart,
  Library, Users, Link2,
  Music,
  Pause,
  Play,
  Repeat, Search,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Skull,
  Sparkles,
  Square,
  Swords,
  Target,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { MusicPlaybackSnapshot, soundEngine } from '../utils/soundEngine';
import { FileUploadButton } from './FileUploadButton';
import { ChapterLinks } from './ChapterLinks';
import { GrimoireModal } from './GrimoireModal';
import { TokenPortrait } from './TokenPortrait';
import { searchText } from '../utils/searchText';
import { mapSoundNames } from '../shared/mapSound';

import './sound-rack.css';
import { ScoreLandscape } from './ScoreLandscape';

const chapters = [
  { id: 'sound-music', label: 'Trilhas', Icon: Music },
  { id: 'sound-library', label: 'Biblioteca', Icon: Library },
  { id: 'sound-users', label: 'Heróis', Icon: Users },
  { id: 'sound-zap', label: 'Efeitos', Icon: Zap },
  { id: 'sound-link2', label: 'Link externo', Icon: Link2 },
];

interface SoundboardModalProps {
  onClose: () => void;
  rack?: Rack;
}

const AMBIENTS: Array<{ key: string; name: string; icon: React.ReactNode }> = [
  { key: 'tavern', name: 'Taverna & Lareira', icon: <Flame className="w-4 h-4 text-[#d4ad5c]" /> },
  { key: 'dungeon', name: 'Masmorra Sombria', icon: <Skull className="w-4 h-4 text-[#a69b88]" /> },
  { key: 'exploration', name: 'Sob as Raízes', icon: <Compass className="w-4 h-4 text-[#74c997]" /> },
  { key: 'rain', name: 'Chuva Noturna', icon: <CloudRain className="w-4 h-4 text-[#7cb4e8]" /> },
  { key: 'boss', name: 'Marcha das Cinzas', icon: <Swords className="w-4 h-4 text-[#e07a7d]" /> },
];

const padGroups = ['Combate', 'Magia', 'Cena', 'Recompensas'] as const;
const SFX_PADS: Array<{ key: string; group: typeof padGroups[number]; name: string; icon: React.ReactNode }> = [
  { key: 'sword', group: 'Combate', name: 'Espada', icon: <Swords className="w-4 h-4 text-[#ece4d5]" /> },
  { key: 'shield', group: 'Combate', name: 'Escudo', icon: <Shield className="w-4 h-4 text-[#d4ad5c]" /> },
  { key: 'arrow', group: 'Combate', name: 'Flecha', icon: <Target className="w-4 h-4 text-[#c2b8a6]" /> },
  { key: 'crit', group: 'Combate', name: 'Crítico', icon: <Zap className="w-4 h-4 text-[#e8c683]" /> },
  { key: 'fireball', group: 'Magia', name: 'Fogo', icon: <Flame className="w-4 h-4 text-[#e07b42]" /> },
  { key: 'thunder', group: 'Magia', name: 'Trovão', icon: <Zap className="w-4 h-4 text-[#7cb4e8]" /> },
  { key: 'spell', group: 'Magia', name: 'Magia', icon: <Wand2 className="w-4 h-4 text-[#c9a8f0]" /> },
  { key: 'heal', group: 'Magia', name: 'Cura', icon: <Heart className="w-4 h-4 text-[#74c997]" /> },
  { key: 'roar', group: 'Cena', name: 'Rugido', icon: <Skull className="w-4 h-4 text-[#e07a7d]" /> },
  { key: 'potion', group: 'Magia', name: 'Poção', icon: <FlaskConical className="w-4 h-4 text-[#6fd49a]" /> },
  { key: 'coin', group: 'Recompensas', name: 'Ouro', icon: <Coins className="w-4 h-4 text-[#e8c683]" /> },
  { key: 'levelup', group: 'Recompensas', name: 'Vitória', icon: <Crown className="w-4 h-4 text-[#d4ad5c]" /> },
  { key: 'door', group: 'Cena', name: 'Porta', icon: <DoorOpen className="w-4 h-4 text-[#b89146]" /> },
  { key: 'steps', group: 'Cena', name: mapSoundNames.steps, icon: <Footprints className="w-4 h-4 text-[#b6a68b]" /> },
  { key: 'doors', group: 'Cena', name: mapSoundNames.doors, icon: <Hand className="w-4 h-4 text-[#c99a66]" /> },
  { key: 'dice', group: 'Cena', name: 'Dados', icon: <Dices className="w-4 h-4 text-[#ece4d5]" /> },
];

const TRACK_CATEGORIES = [
  { id: 'all', label: 'Todas' },
  { id: 'combat', label: 'Combate' },
  { id: 'ambient', label: 'Exploração' },
  { id: 'tavern', label: 'Taverna' },
  { id: 'boss', label: 'Chefe' },
  { id: 'drama', label: 'Drama' },
] as const;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const SoundboardModal: React.FC<SoundboardModalProps> = ({ onClose, rack }) => {
  const {
    campaign,
    role,
    activeAmbientName, listenToRoom, isConnected,
    triggerSound:sendSound,
    updateCampaign,
    playCharacterTheme,
  } = useCampaignFields(
    'campaign', 'role', 'activeAmbientName','listenToRoom','isConnected', 'triggerSound', 'updateCampaign',
    'playCharacterTheme'
  );

  const position=soundEngine.roomPosition();
  const landscape=AMBIENTS.find(a=>a.name===activeAmbientName);
  const [syncing,setSyncing]=useState(false);
  useEffect(()=>{
    if(!syncing)return;
    const timer=window.setTimeout(()=>setSyncing(false),1200);
    return ()=>window.clearTimeout(timer);
  },[syncing]);
  const [transitionMs,setTransition]=useState(()=>{
    try {
      const stored=Number(localStorage.getItem('chronicles:music-transition')??1500);
      if([0,1500,4000].includes(stored))return stored;
    }catch{}
    return 1500;
  });
  const [blend,setBlend]=useState(()=>soundEngine.musicTransition());
  const triggerSound=React.useCallback<typeof sendSound>(payload=>sendSound(payload.action==='ambient'?{...payload,transitionMs}:payload),[sendSound,transitionMs]);
  const [musicVol, setMusicVol] = useState(Math.round(soundEngine.getMusicVolume() * 100));
  const [mapVol, setMapVol] = useState(Math.round(soundEngine.getMapVolume() * 100));
  const [sfxVol, setSfxVol] = useState(Math.round(soundEngine.getSfxVolume() * 100));
  const [muted, setMuted] = useState(soundEngine.getMuted());
  const [loopOne, setLoopOne] = useState(soundEngine.getLoop());
  const [shuffleMode, setShuffleMode] = useState(soundEngine.getShuffle());
  const [playbackRate, setPlaybackRate] = useState(soundEngine.getPlaybackRate());
  const [snap, setSnap] = useState<MusicPlaybackSnapshot>(() => soundEngine.getPlaybackSnapshot());

  const [customUrl, setCustomUrl] = useState('');
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackCat, setNewTrackCat] = useState<string>('ambient');
  const [trackFilter, setTrackFilter] = useState<string>('all');
  const [trackSearch, setTrackSearch] = useState('');

  const [padSearch, setPadSearch] = useState('');
  const matchingPads = SFX_PADS.filter(pad => searchText(pad.name + ' ' + pad.group).includes(searchText(padSearch)));
  const tracks = campaign.customMusicTracks || [];
  const filteredTracks = tracks.filter((t) => {
    const catOk = trackFilter === 'all' || (t.category || 'ambient') === trackFilter;
    const qOk = !trackSearch.trim() || searchText(t.title).includes(searchText(trackSearch));
    return catOk && qOk;
  });

  const currentTrackIndex = tracks.findIndex(
    (t) => t.title === activeAmbientName || (snap.currentUrl && snap.currentUrl.includes(t.url))
  );

  const playTrackByIndex = (idx: number) => {
    if (tracks.length === 0) return;
    const safeIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
    const trk = tracks[safeIdx];
    triggerSound({
      action: 'ambient',
      presetKey: 'custom',
      name: trk.title,
      customUrl: trk.url,
    });
  };

  const playNextTrack = () => {
    if (tracks.length === 0) return;
    if (shuffleMode && tracks.length > 1) {
      let next = Math.floor(Math.random() * tracks.length);
      if (next === currentTrackIndex) next = (next + 1) % tracks.length;
      playTrackByIndex(next);
      return;
    }
    playTrackByIndex(currentTrackIndex >= 0 ? currentTrackIndex + 1 : 0);
  };

  const playPrevTrack = () => {
    if (tracks.length === 0) return;
    playTrackByIndex(currentTrackIndex >= 0 ? currentTrackIndex - 1 : 0);
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSnap(soundEngine.getPlaybackSnapshot());
      setBlend(soundEngine.musicTransition());
    }, 200);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (role !== 'gm') {
      soundEngine.configurePlaylist([], null);
      return;
    }
    soundEngine.configurePlaylist(
      tracks.map((t) => ({ title: t.title, url: t.url })),
      (trk) => {
        triggerSound({
          action: 'ambient',
          presetKey: 'custom',
          name: trk.title,
          customUrl: trk.url,
        });
      }
    );
    // Keep playlist auto-advance alive even after SoundboardModal closes!
  }, [role, tracks, triggerSound]);

  const handleMusicVolChange = (val: number) => {
    setMusicVol(val);
    soundEngine.setMusicVolume(val / 100);
  };

  const handleSfxVolChange = (val: number) => {
    setSfxVol(val);
    soundEngine.setSfxVolume(val / 100);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const toggleLoopMode = () => {
    const next = !loopOne;
    setLoopOne(next);
    soundEngine.setLoop(next);
  };

  const changeRate = (rate: number) => {
    setPlaybackRate(rate);
    soundEngine.setPlaybackRate(rate);
  };

  const mapSources = soundEngine.getMapSoundCount();
  const ownRack = useRack(campaign.id);
  const {pads,toggle,pin,pinned,preview,setPreview} = rack ?? ownRack;
  const silent = preview && (muted || sfxVol === 0);
  const playPad = (pad: Pad) => {
    if (preview) soundEngine.playSfxPreset(pad.key);
    else triggerSound({ action:'sfx', presetKey:pad.key, name:pad.name });
  };
  const heroesWithThemes = campaign.characters.filter((c) => Boolean(c.themeMusicUrl));

  return (
    <GrimoireModal
      title="Mesa de Som & Trilha Sonora"
      icon={<Volume2 className="w-4 h-4" />}
      onClose={onClose}
      size={role==="gm"?"xl":"lg"}
      bodyClassName="sound-desk p-4 sm:p-5 space-y-4 text-xs"
    >
      <section className="session-mixer" data-muted={muted} aria-label="Mesa de som ao vivo">
        <header><span className="music-signal" data-playing={!!activeAmbientName && !snap.isPaused && !blend.failed && !muted && musicVol > 0} aria-hidden="true"><i/><i/><i/><i/></span><div><small role="status">{blend.failed?'Falha ao carregar a trilha':blend.waiting?'Carregando trilha…':blend.ending?'Encerrando…':blend.progress<1?'Transição em curso':snap.isPaused?'Em pausa':'Trilha da mesa'}</small>
          <strong>{activeAmbientName || 'Sem trilha'}</strong></div>
          {role==='gm' && activeAmbientName && isConnected &&
            <button type="button" className="score-sync" title="Retomar a trilha da sala só neste dispositivo" disabled={syncing} onClick={()=>{listenToRoom();setSyncing(true)}}>
              <RefreshCw size={14} className={syncing?'animate-spin':''}/> Ressincronizar
            </button>}
          <button type="button" aria-pressed={muted} onClick={toggleMute} title="Silenciar ou reativar o som neste dispositivo">
            {muted ? <VolumeX size={16}/> : <Volume2 size={16}/>} {muted ? 'Silenciado' : 'Som local'}
          </button>
        </header>
        {blend.progress<1 && !blend.waiting && <div aria-hidden="true" className="score-progress"><i style={{transform:'scaleX('+(blend.ending?1-blend.progress:blend.progress)+')'}}/></div>}
        <div className="mixer-channels">
          {[
            {label:'Música', volume:musicVol, change:handleMusicVolChange, icon:<Music size={14}/>},
            {label:'Ambiente do mapa', volume:mapVol, change:(v:number) => {setMapVol(v); soundEngine.setMapVolume(v/100);}, icon:<Compass size={14}/>},
            {label:'Efeitos', volume:sfxVol, change:handleSfxVolChange, icon:<Zap size={14}/>},
          ].map(ch => <label key={ch.label}>{ch.icon}<span>{ch.label}</span><output>{ch.volume}%</output>
            <input type="range" aria-label={'Volume local · '+ch.label} min={0} max={100} value={ch.volume} onChange={e=>ch.change(Number(e.target.value))}/>
          </label>)}
        </div>
        <footer><span><Compass size={12}/>{mapSources === 1 ? '1 fonte ao alcance' : mapSources+' fontes ao alcance'}</span>
          {role === 'gm' && <div className="quick-foley" aria-label="Efeitos rápidos">{pads.map(pad =>
            <Cue key={pad.key} pad={pad} play={playPad} preview={preview} disabled={silent}/>)}</div>}
        </footer>
        {role==='gm' && <div className="rack-actions">
          <button type="button" aria-pressed={preview} onClick={()=>setPreview(!preview)}>
            {preview?<Headphones size={15}/>:<Radio size={15}/>}{preview?'Só eu':'Mesa inteira'}
          </button>
          <span role="status">{silent?'Reative o som e aumente Efeitos':preview?'Prévia privada dos efeitos · músicas continuam públicas':'Clique em Mesa inteira para testar em privado'}</span>
          {rack && <button type="button" onClick={()=>{pin(!pinned);if(!pinned)onClose()}}><Pin size={14}/>{pinned?'Desafixar do mapa':'Fixar no mapa'}</button>}
        </div>}

      </section>
      <div className="sound-chapters space-y-4">
          {role !== 'gm' ? (
            <section className="listener-score" data-score={landscape?.key||'night'}>
              <ScoreLandscape scene={landscape?.key||'night'}/>
              <div>
                <small><Headphones size={14}/> {isConnected?'Na mesa':'Reconectando…'}</small>
                <h3 className="listener-title">{activeAmbientName||'Sem trilha'}</h3>
                {activeAmbientName&&position.duration>0&&<div className="score-time">
                  <span>{formatTime(position.currentTime)}</span>
                  <progress aria-label="Posição local da trilha" max={position.duration} value={position.currentTime}/>
                  <span>{formatTime(position.duration)}</span>
                </div>}
                <p>{!activeAmbientName?'Quando o mestre iniciar uma música, ela tocará aqui.':muted||musicVol===0?'O volume da música está desligado neste dispositivo.':blend.failed?'A faixa não carregou. Tente retomar a música da sala.':'Se a música travar, retome do ponto da sala. Só você ouvirá a mudança.'}</p>
                {activeAmbientName&&<button type="button" disabled={!isConnected||syncing}
                  onClick={()=>{listenToRoom();setSyncing(true)}}>
                  <RefreshCw size={15} className={syncing?'animate-spin':''}/>{syncing?'Retomando…':'Retomar trilha'}
                </button>}
              </div>
              <footer>Os três volumes são locais. O mestre escolhe a trilha e os efeitos da mesa.</footer>
            </section>
          ) : (
            <>
              <ChapterLinks chapters={chapters.filter(ch => ch.id !== 'sound-users' || heroesWithThemes.length > 0)} />
              <div id="sound-music" tabIndex={-1} className="score-timing" role="group" aria-label="Transição musical da mesa">
                <svg viewBox="0 0 48 24" width="46" height="24" fill="none" strokeWidth="1.6" aria-hidden="true">
                  <path stroke="#af8653" d="M1 3C26 3 22 21 47 21"/><path stroke="#88b8cb" d="M1 21C26 21 22 3 47 3"/>
                  <path fill="#f2d598" d="M24 8l4 4-4 4-4-4z"/>
                </svg>
                <div><strong>Transição musical</strong><small>Ao trocar a trilha de todos</small></div>
                {[0,1500,4000].map(ms=><button type="button" key={ms} aria-pressed={transitionMs===ms} data-duration={ms}
                  onClick={()=>{setTransition(ms);try{localStorage.setItem('chronicles:music-transition',String(ms))}catch{}}}>
                  {ms===0?'Corte':ms===1500?'Suave · 1,5 s':'Lenta · 4 s'}</button>)}
              </div>
              {/* Active Music Deck Player (Play/Pause, Seek, Prev/Next, Loop/Shuffle, Fade Out, Speed) */}
              <div className="score-deck rpg-card rounded-xl p-3.5 border border-amber-500/45 bg-gradient-to-r from-amber-950/35 via-black/40 to-amber-950/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-amber-100 truncate">
                        {activeAmbientName || 'Escolha uma trilha'}
                      </div>
                      <div className="text-[10px] opacity-70">
                        {snap.duration > 0
                          ? `${formatTime(snap.currentTime)} / ${formatTime(snap.duration)} • ${loopOne ? 'Repetir Faixa' : shuffleMode ? 'Playlist Aleatória' : 'Playlist Contínua'}`
                          : activeAmbientName
                            ? blend.failed?'Escolha outra faixa ou tente novamente':'Trilha de ambiente'
                            : 'Selecione um ambiente ou uma música da biblioteca'}
                      </div>
                    </div>
                  </div>

                  {/* Transport Controls */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(tracks.length>0||!!snap.currentUrl) && <>
                    <button
                      type="button"
                      onClick={playPrevTrack}
                      disabled={tracks.length === 0}
                      className="rpg-card p-1.5 rounded hover:border-amber-400 cursor-pointer disabled:opacity-35"
                      title="Faixa Anterior"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (snap.duration > 0 || snap.isPaused) {
                          soundEngine.togglePauseMusic();
                          setSnap(soundEngine.getPlaybackSnapshot());
                        } else if (tracks.length > 0) {
                          playTrackByIndex(currentTrackIndex >= 0 ? currentTrackIndex : 0);
                        }
                      }}
                      disabled={tracks.length === 0 && !snap.duration}
                      className="rpg-btn-primary px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer disabled:opacity-35"
                      title={snap.isPlaying ? 'Pausar (Local)' : 'Tocar / Retomar'}
                    >
                      {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{snap.isPlaying ? 'Pausar' : 'Tocar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={playNextTrack}
                      disabled={tracks.length === 0}
                      className="rpg-card p-1.5 rounded hover:border-amber-400 cursor-pointer disabled:opacity-35"
                      title="Próxima Faixa"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={toggleLoopMode}
                      aria-pressed={loopOne}
                      className={`p-1.5 rounded border cursor-pointer transition ${
                        loopOne
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'rpg-card opacity-70 hover:opacity-100'
                      }`}
                      title={loopOne ? 'Repetir Faixa Atual (Ativo)' : 'Tocar Playlist em Sequência'}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !shuffleMode;
                        setShuffleMode(next);
                        soundEngine.setShuffle(next);
                        if (next && loopOne) {
                          setLoopOne(false);
                        }
                      }}
                      className={`p-1.5 rounded border cursor-pointer transition ${
                        shuffleMode
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                          : 'rpg-card opacity-70 hover:opacity-100'
                      }`}
                      aria-pressed={shuffleMode}
                      title="Modo Aleatório (Shuffle)"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                    </>}
                    {activeAmbientName && (
                      <>
                        <button
                          type="button"
                          onClick={()=>triggerSound({action:'stop-ambient',presetKey:'',name:'',transitionMs:transitionMs||1500})}
                          disabled={blend.ending}
                          className="score-stop rpg-card px-2 py-1 rounded text-[11px] text-amber-200 hover:border-amber-400 cursor-pointer"
                          title="Reduzir o volume de todos até o silêncio"
                        >
                          {blend.ending?'Encerrando…':transitionMs===4000?'Encerrar em 4 s':'Encerrar em 1,5 s'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerSound({ action: 'stop-ambient', presetKey: '', name: '' })
                          }
                          className="rpg-btn-crimson px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                          title="Parar música imediatamente"
                        >
                          <Square className="w-3 h-3" /> Parar
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {snap.currentUrl && (
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-dice text-[10px] w-9 text-amber-200/80">
                    {formatTime(snap.currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    aria-label="Posição na faixa"
                    max={Math.max(1, snap.duration)}
                    step={0.5}
                    value={Math.min(snap.currentTime, snap.duration || 1)}
                    disabled={snap.duration <= 0}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      soundEngine.seekMusic(t);
                      setSnap((prev) => ({ ...prev, currentTime: t }));
                    }}
                    className="flex-1 accent-amber-400 cursor-pointer disabled:opacity-35"
                  />
                  <span className="font-mono-dice text-[10px] w-9 text-right opacity-75">
                    {formatTime(snap.duration)}
                  </span>
                  <select
                    value={playbackRate}
                    onChange={(e) => changeRate(Number(e.target.value))}
                    className="rpg-input py-0.5 px-1.5 text-[10px] font-mono-dice"
                    title="Velocidade de reprodução"
                  >
                    <option value={0.85}>0.85×</option>
                    <option value={1}>1.0×</option>
                    <option value={1.15}>1.15×</option>
                  </select>
                </div>)}
                <div className="score-landscapes" aria-label="Trilhas de ambiente" role="group">
                  {AMBIENTS.map(amb=><button key={amb.key} data-score={amb.key} type="button"
                    aria-pressed={!blend.failed&&!snap.currentUrl&&activeAmbientName===amb.name}
                    onClick={()=>triggerSound({action:'ambient',presetKey:amb.key,name:amb.name})}>
                    <ScoreLandscape scene={amb.key}/>
                    <span>{amb.icon}{amb.name}</span>
                  </button>)}
                </div>
              </div>

              {/* GM PC Music Library with Categories & Search */}
              <div id="sound-library" tabIndex={-1} className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm">
                    Biblioteca de Músicas do PC ({tracks.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      value={newTrackTitle}
                      onChange={(e) => setNewTrackTitle(e.target.value)}
                      placeholder="Nome (opcional)"
                      className="rpg-input py-1 text-xs w-36"
                    />
                    <select
                      value={newTrackCat}
                      onChange={(e) => setNewTrackCat(e.target.value)}
                      className="rpg-input py-1 text-xs"
                    >
                      {TRACK_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <FileUploadButton
                      accept="audio/*"
                      label="Subir MP3 / OGG / WAV"
                      onUploaded={(url, fname) => {
                        const title = newTrackTitle.trim() || fname.replace(/\.[^.]+$/, '');
                        updateCampaign((p) => ({
                          ...p,
                          customMusicTracks: [
                            ...(p.customMusicTracks || []),
                            {
                              id: `trk-${Date.now()}`,
                              title,
                              url,
                              category: newTrackCat as 'ambient' | 'combat' | 'tavern' | 'boss' | 'drama',
                            },
                          ],
                        }));
                        setNewTrackTitle('');
                      }}
                    />
                  </div>
                </div>

                {/* Category Filter Pills + Search */}
                {tracks.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {TRACK_CATEGORIES.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setTrackFilter(c.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-display font-semibold cursor-pointer transition ${
                            trackFilter === c.id
                              ? 'bg-amber-500/25 border border-amber-400 text-amber-200'
                              : 'rpg-card opacity-75 hover:opacity-100'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <input
                      value={trackSearch}
                      onChange={(e) => setTrackSearch(e.target.value)}
                      placeholder="Filtrar música..."
                      className="rpg-input py-0.5 px-2 text-[11px] w-40"
                    />
                  </div>
                )}

                {filteredTracks.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {filteredTracks.map((trk) => {
                      const isThisPlaying = activeAmbientName === trk.title;
                      return (
                        <div
                          key={trk.id}
                          className={`rpg-card rounded-xl p-2.5 flex items-center justify-between gap-2 transition ${
                            isThisPlaying ? 'border-amber-400 bg-amber-500/12' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate text-[#ece4d5] flex items-center gap-1.5">
                              {isThisPlaying && <Music className="w-3 h-3 text-[#d4ad5c] shrink-0" />}
                              <span className="truncate">{trk.title}</span>
                            </div>
                            <div className="text-[10px] text-[#8c8374]">
                              {TRACK_CATEGORIES.find((c) => c.id === trk.category)?.label || 'Exploração'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() =>
                                triggerSound({
                                  action: 'ambient',
                                  presetKey: 'custom',
                                  name: trk.title,
                                  customUrl: trk.url,
                                })
                              }
                              className="rpg-btn-primary px-2 py-1 rounded text-[11px] cursor-pointer"
                            >
                              ▶ Tocar
                            </button>
                            <button
                              onClick={() =>
                                updateCampaign((p) => ({
                                  ...p,
                                  customMusicTracks: p.customMusicTracks.filter((x) => x.id !== trk.id),
                                }))
                              }
                              className="text-red-400 p-1 cursor-pointer"
                              title="Remover faixa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] opacity-65 italic">
                    {tracks.length === 0
                      ? 'Suba arquivos MP3, OGG ou WAV do seu PC acima para criar sua trilha sonora sincronizada com os jogadores!'
                      : 'Nenhuma faixa encontrada nesse filtro.'}
                  </div>
                )}
              </div>

              {/* Character Theme Songs */}
              {heroesWithThemes.length > 0 && (
                <div id="sound-users" tabIndex={-1} className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="font-display font-bold text-sm flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Temas Épicos dos Personagens
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {heroesWithThemes.map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => playCharacterTheme(ch,transitionMs)}
                        className="rpg-card p-2 rounded-xl flex items-center justify-between gap-2 hover:border-amber-400 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <TokenPortrait name={ch.name} imageUrl={ch.portraitUrl} playerColor={ch.playerColor || ch.tokenColor}
                            frameStyle={ch.tokenFrameStyle} sizePx={34}/>
                          <div className="text-left min-w-0">
                            <div className="font-bold truncate">{ch.name}</div>
                            <div className="text-[10px] opacity-75 truncate">
                              {ch.themeMusicTitle || 'Música Tema'}
                            </div>
                          </div>
                        </div>
                        <span className="rpg-btn-primary px-2 py-1 rounded text-[11px]">▶ Tocar</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Improved Studio-Quality SFX Pads (14 Foley Presets) */}
              <div id="sound-zap" tabIndex={-1} className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <h3 className="font-display font-bold text-xs uppercase tracking-[0.14em] text-[#a69b88]">
                  Efeitos sonoros · {pads.length}/6 favoritos {pads.length===6 && <small>· Desmarque uma estrela para trocar</small>}
                </h3>
                <label className="foley-search"><Search size={15} aria-hidden="true"/>
                  <input type="search" value={padSearch} onChange={e=>setPadSearch(e.target.value)}
                    aria-label="Buscar efeito sonoro" placeholder="Buscar efeito ou categoria"/>
                </label>
                {!matchingPads.length && <p role="status">Nenhum efeito corresponde à busca.</p>}
                <div className="foley-library">
                  {padGroups.map(group => {
                    const groupPads = matchingPads.filter(pad => pad.group === group);
                    return groupPads.length > 0 && <section key={group} aria-label={group}>
                      <h4>{group}</h4>
                      <div>{groupPads.map(pad => {
                        const chosen=pads.includes(pad);
                        const limit=chosen ? pads.length===1 : pads.length===6;
                        const hint=limit?(chosen?'Mantenha ao menos um favorito':'Remova um favorito para liberar espaço'):(chosen?'Remover dos favoritos':'Adicionar aos favoritos');
                        return <div key={pad.key} className="rack-pair">
                          <Cue pad={pad} play={playPad} preview={preview} disabled={silent}/>
                          <button type="button" aria-label={hint+' · '+pad.name} title={hint} aria-pressed={chosen}
                            disabled={limit} onClick={()=>toggle(pad)}><Star size={13} fill={chosen?'currentColor':'none'}/></button>
                        </div>
                      })}</div>
                    </section>;
                  })}
                </div>
              </div>

              {/* External Audio URL */}
              <div id="sound-link2" tabIndex={-1} className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <label className="font-display font-semibold text-xs uppercase tracking-[0.12em] text-[#a69b88] block">
                  Link Direto de Áudio Externo (.mp3 / .ogg)
                </label>
                <div className="flex gap-2">
                  <input
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://exemplo.com/trilha.mp3"
                    className="rpg-input flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = customUrl.trim();
                      if (!trimmed) return;
                      const title = newTrackTitle.trim() || 'Trilha Externa';
                      updateCampaign((p) => ({
                        ...p,
                        customMusicTracks: (p.customMusicTracks || []).some((x) => x.url === trimmed)
                          ? p.customMusicTracks
                          : [
                              ...(p.customMusicTracks || []),
                              {
                                id: `trk-${Date.now()}`,
                                title,
                                url: trimmed,
                                category: newTrackCat as 'ambient' | 'combat' | 'tavern' | 'boss' | 'drama',
                              },
                            ],
                      }));
                      triggerSound({
                        action: 'ambient',
                        presetKey: 'custom',
                        name: title,
                        customUrl: trimmed,
                      });
                      setCustomUrl('');
                      setNewTrackTitle('');
                    }}
                    className="rpg-btn-primary px-3 py-1.5 rounded cursor-pointer"
                  >
                    Salvar e Tocar
                  </button>
                </div>
              </div>
            </>
          )}
      </div>
    </GrimoireModal>
  );
};

type Pad = typeof SFX_PADS[number];
const defaults = ['doors','steps','sword','dice'];
const resolvePad = (key:string) => SFX_PADS.find(p=>p.key===key);
function useRack(id:string) {
  const store = 'chronicles:foley:'+id;
  const [pads,setPads] = useState<Pad[]>(()=>{
    try {
      const saved:unknown=JSON.parse(localStorage.getItem(store) || 'null');
      if(Array.isArray(saved)){
        const valid = [...new Set(saved)].map(resolvePad).filter((p):p is Pad=>!!p).slice(0,6);
        if(valid.length) return valid;
      }
    } catch { /* Use defaults when storage is unavailable. */ }
    return defaults.map(key=>resolvePad(key)!);
  });
  const [pinned,pin] = useState(false);
  const [preview,setPreview] = useState(false);
  function toggle(pad:Pad) {
    const next=pads.includes(pad)?pads.filter(item=>item!==pad):[...pads,pad];
    if(next.length<1||next.length>6)return;
    setPads(next);
    try {localStorage.setItem(store,JSON.stringify(next.map(p=>p.key)))} catch { /* session only */ }
  }
  return {pads,toggle,pin,pinned,preview,setPreview};
}
type Rack = ReturnType<typeof useRack>;

function Cue({pad,play,preview=false,disabled=false}:{pad:Pad;play:(pad:Pad)=>void;preview?:boolean;disabled?:boolean}){
  const label = (preview?'Ouvir em privado':'Tocar para a mesa')+' · '+pad.name;
  return <button type="button" className="rack-cue" aria-label={label} title={label} data-pad={pad.key}
    disabled={disabled} data-preview={preview} onClick={event=>{
      play(pad);
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        event.currentTarget.animate([{backgroundColor:preview?'#315a6b':'#785533'},{backgroundColor:'transparent'}],{duration:530});
        event.currentTarget.querySelector('svg')?.animate([{transform:'scale(.84)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:340});
      }
    }}>{pad.icon}<span>{pad.name}</span></button>;
}

type DeskProps={open:boolean;blocked:boolean;setOpen:(value:boolean)=>void};
export function SoundDesk(props:DeskProps){
  const {campaign,role}=useCampaignFields('campaign','role');
  if(role!=='gm')return props.open?<SoundboardModal onClose={()=>props.setOpen(false)}/>:null;
  return <MasterDesk key={campaign.id} {...props} id={campaign.id}/>;
}
function MasterDesk({open,blocked,setOpen,id}:DeskProps & {id:string}){
  const rack=useRack(id);
  const [position,move]=useState<{x:number;y:number}>();
  if(open)return <SoundboardModal onClose={()=>setOpen(false)} rack={rack}/>;
  if(blocked||!rack.pinned)return null;
  return <FloatingRack rack={rack} position={position} move={move} edit={()=>setOpen(true)}/>;
}

function FloatingRack({rack,position,move,edit}:{rack:Rack;position?:{x:number;y:number};move:(p:{x:number;y:number})=>void;edit:()=>void}){
  const {triggerSound}=useCampaignFields('triggerSound');
  const {preview,setPreview}=rack;
  const [silent,setSilent]=useState(false);
  useEffect(()=>{
    if(!preview)return;
    const check=()=>setSilent(soundEngine.getMuted()||soundEngine.getSfxVolume()<=.005);
    check();
    const timer=window.setInterval(check,400);
    return ()=>window.clearInterval(timer);
  },[preview]);
  const ref=React.useRef<HTMLElement>(null);
  const drag=React.useRef<{x:number;y:number}>();
  const place=React.useCallback((x:number,y:number)=>{
    const box=ref.current!;
    move({x:Math.max(6,Math.min(x,innerWidth-box.offsetWidth-6)),y:Math.max(6,Math.min(y,innerHeight-box.offsetHeight-6))});
  },[move]);
  React.useLayoutEffect(()=>{
    const box=ref.current!;
    const fit=()=>place(box.offsetLeft,box.offsetTop);
    const observer=new ResizeObserver(fit);
    observer.observe(box);
    window.addEventListener('resize',fit);
    return ()=>{observer.disconnect();window.removeEventListener('resize',fit)};
  },[place]);
  return <aside className="map-foley" ref={ref} aria-label="Efeitos rápidos" data-preview={preview} style={{left:position?.x,top:position?.y}}
    onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
    <header>
      <button type="button" className="rack-grip" title="Arraste ou mova com as setas" aria-label="Mover efeitos com as setas"
        onPointerDown={e=>{
          const box=ref.current!;
          drag.current={x:e.clientX-box.offsetLeft,y:e.clientY-box.offsetTop};
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e=>{if(drag.current&&e.currentTarget.hasPointerCapture(e.pointerId))place(e.clientX-drag.current.x,e.clientY-drag.current.y)}}
        onLostPointerCapture={()=>{drag.current=undefined}}
        onKeyDown={e=>{
          if(!['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.key))return;
          e.stopPropagation();e.preventDefault();
          const box=ref.current!;
          place(box.offsetLeft+(e.key==='ArrowLeft'?-16:e.key==='ArrowRight'?16:0),box.offsetTop+(e.key==='ArrowUp'?-16:e.key==='ArrowDown'?16:0))
        }}><GripVertical size={15}/></button>
      <button type="button" className="rack-mode" aria-pressed={preview} title={preview?'Transmitir efeitos para a mesa':'Testar efeitos em privado'} onClick={()=>setPreview(!preview)}>
        {preview?<Headphones size={14}/>:<Radio size={14}/>}{preview?'Só eu':'Mesa inteira'}
      </button>
      <button type="button" onClick={edit} title="Abrir mesa de som"><SlidersHorizontal size={14}/></button>
      <button type="button" onClick={()=>rack.pin(false)} title="Desafixar do mapa"><X size={15}/></button>
    </header>
    {preview&&silent&&<small role="status">Efeitos silenciados neste dispositivo</small>}
    <div>{rack.pads.map(pad=><Cue key={pad.key} pad={pad} preview={preview} disabled={preview&&silent} play={p=>preview?soundEngine.playSfxPreset(p.key):triggerSound({action:'sfx',presetKey:p.key,name:p.name})}/>)}</div>
  </aside>
}
