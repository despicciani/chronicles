import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';

export function TitleMusic() {
  const player = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const enabled = useRef(true);

  useEffect(() => {
    const track = new Audio('/audio/vigilia-das-cinzas.wav');
    track.loop = true;
    track.volume = soundEngine.getMuted() ? 0 : soundEngine.getMusicVolume() * 0.35;
    player.current = track;
    try { enabled.current = localStorage.getItem('chronicles_title_music') !== 'off'; } catch { /* session only */ }
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const start = () => {
      if (enabled.current && track.paused) void track.play().catch(() => {});
    };
    track.addEventListener('playing', onPlay);
    track.addEventListener('pause', onPause);
    start();
    // Chromium may require a gesture before allowing the first playback.
    window.addEventListener('click', start);
    return () => {
      player.current = null;
      window.removeEventListener('click', start);
      track.removeEventListener('playing', onPlay);
      track.removeEventListener('pause', onPause);
      const volume = track.volume;
      const startTime = performance.now();
      const fade = () => {
        const remaining = Math.max(0, 1 - (performance.now() - startTime) / 400);
        track.volume = volume * remaining;
        if (remaining > 0 && !track.paused) requestAnimationFrame(fade);
        else { track.pause(); track.removeAttribute('src'); track.load(); }
      };
      fade();
    };
  }, []);

  function toggle() {
    const track = player.current;
    if (!track) return;
    enabled.current = track.paused;
    if (enabled.current) void track.play().catch(() => {});
    else track.pause();
    try { localStorage.setItem('chronicles_title_music', enabled.current ? 'on' : 'off'); } catch { /* session only */ }
  }
  const label = playing ? 'Pausar música do menu' : 'Tocar música do menu';
  return <button type="button" aria-label={label} title={label} onClick={toggle}>
    {playing ? <Volume2 size={16} /> : <VolumeX size={16} />}
  </button>;
}
