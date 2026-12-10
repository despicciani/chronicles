import { TABLE_VERSION } from '../../shared/version';
import { ArrowLeft, ArrowRight, BookOpen, Pause, Play, Swords } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { TitleMusic } from './TitleMusic';

export interface TitleScene {
  src: string;
  label: string;
  motif: 'crown' | 'moon' | 'tree';
  pixelArt?: boolean;
  objectPosition: string;
}

interface Props {
  scene: TitleScene;
  index: number;
  count: number;
  invitation?: { name: string; gm: string };
  onMaster: () => void;
  onPlayer: () => void;
  onTurnPage: (direction: number) => void;
}

export function TitleScreen({ scene, index, count, invitation, onMaster, onPlayer, onTurnPage }: Props) {
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem('chronicles_title_motion') === 'paused'; } catch { return false; }
  });
  function toggleMotion() {
    setPaused(!paused);
    try { localStorage.setItem('chronicles_title_motion', paused ? 'playing' : 'paused'); } catch { /* session only */ }
  }
  return (
    <main className="sanctum" data-paused={paused} data-motif={scene.motif}>
      <div className="sanctum-scene" key={scene.src}>
        <img src={scene.src} alt="" draggable={false} style={{ objectPosition: scene.objectPosition }}
          className={scene.pixelArt ? 'pixel-art-scene' : undefined} />
        {scene.motif === 'crown' && <div aria-hidden="true" className="sanctum-embers">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <i key={i} style={{
            '--delay': `-${i * 1.7}s`, '--duration': `${6 + i % 4}s`, left: `${12 + i * 10}%`
          } as CSSProperties} />)}
        </div>}
      </div>
      <div className="sanctum-layout">
        <section className="sanctum-title">
            <div className="sanctum-seal" aria-hidden="true">
              <svg viewBox="0 0 68 78" width="53" height="61" fill="none" stroke="currentColor">
                <path d="M34 2 58 15v23c0 13-11 23-24 31C21 61 10 51 10 38V15Z" strokeOpacity=".5"/>
                {scene.motif === 'crown' && <g><path d="m17 28 9 5 8-13 8 13 9-5-5 15H22Z" fill="#352626" strokeWidth="1.5"/>
                  <path d="M23 40h22m-21 6h20m-10-17 3 5-3 4-3-4z"/></g>}
                {scene.motif === 'moon' && <g><path d="M38 20a14 14 0 1 0 9 21 16 16 0 0 1-9-21Z" fill="currentColor" fillOpacity=".22"/>
                  <path d="m45 21 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></g>}
                {scene.motif === 'tree' && <path d="M34 49V19m0 16-10-8-2-8m12 21 11-9 2-9m-14 6 7-8m-12 11-8-1m21 4 7-1M25 49q9-5 18 0" strokeWidth="1.8"/>}
                <path d="M34 4v12m-6-5h12m-8 42 2 23 2-23"/>
              </svg>
            </div>
            <h1>Chronicles</h1>
            <p className="sanctum-subtitle">Mesa virtual de RPG · v{TABLE_VERSION}</p>
            {invitation && <p className="sanctum-invitation">Convite de {invitation.gm}<strong>{invitation.name}</strong></p>}
            <nav aria-label="Entrar na mesa" className="sanctum-menu">
              {!invitation && <button type="button" data-role="master" onClick={onMaster}>
                <BookOpen aria-hidden="true" />
                <span><strong>Mestrar</strong><small>Criar ou continuar campanha</small></span>
                <ArrowRight aria-hidden="true" />
              </button>}
              <button type="button" data-role="player" onClick={onPlayer}>
                <Swords aria-hidden="true" />
                <span><strong>Jogar</strong><small>{invitation ? 'Aceitar convite' : 'Entrar em uma mesa'}</small></span>
                <ArrowRight aria-hidden="true" />
              </button>
            </nav>
        </section>
        <footer className="sanctum-caption">
            <div aria-live="polite"><small>Cenário {index + 1} de {count}</small><strong>{scene.label}</strong></div>
            <div className="sanctum-controls">
              <TitleMusic />
              <button className="motion-control" type="button" aria-label="Pausar animações" aria-pressed={paused}
                title={paused ? 'Retomar animações' : 'Pausar animações'} onClick={toggleMotion}>
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
              <button type="button" aria-label="Cenário anterior" title="Cenário anterior" onClick={() => onTurnPage(-1)}><ArrowLeft size={17} /></button>
              <button type="button" aria-label="Próximo cenário" title="Próximo cenário" onClick={() => onTurnPage(1)}><ArrowRight size={17} /></button>
            </div>
        </footer>
      </div>
    </main>
  );
}
