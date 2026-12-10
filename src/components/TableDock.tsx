import { useSyncExternalStore } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTableBookmark } from './useTableBookmark';

const desktop = '(min-width: 960px)';
function subscribe(onChange: () => void) {
  const media = window.matchMedia(desktop);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
export function useTableDock() {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(desktop).matches);
  const [mode, setMode] = useTableBookmark<'side' | 'full'>('reading-mode', 'full');
  return { wide, pinned: wide && mode === 'side', toggle: () => setMode(mode === 'full' ? 'side' : 'full') };
}
export function DockButton({ dock }: { dock: ReturnType<typeof useTableDock> }) {
  if (!dock.wide) return null;
  const Icon = dock.pinned ? PanelLeftClose : PanelLeftOpen;
  const label = dock.pinned ? 'Ampliar leitura' : 'Consultar ao lado do mapa';
  return <button type="button" className="rpg-btn-ghost table-dock-toggle" onClick={dock.toggle}
    title={label} aria-label={label} aria-pressed={dock.pinned}><Icon size={16}/><span>{dock.pinned ? 'Ampliar' : 'Ao lado do mapa'}</span></button>;
}
