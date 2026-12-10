import { TriangleAlert } from 'lucide-react';

export function WeaponTrainingWarning({ full, iconOnly }: { full?: boolean; iconOnly?: boolean }) {
  const detail = 'Sem proficiência · Desvantagem no acerto';
  if (iconOnly) return <span title={detail} className="absolute left-0 top-0 rounded-sm bg-stone-950 text-amber-200">
    <TriangleAlert size={12} aria-hidden="true" />
  </span>;
  return <span title={detail} className="inline-flex items-center gap-1 text-xs text-amber-200">
    <TriangleAlert size={13} aria-hidden="true" className="shrink-0" />
    {full ? detail : 'Desvantagem'}
  </span>;
}
