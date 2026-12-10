import type { LucideIcon } from 'lucide-react';

export function ChapterLinks({ chapters }: { chapters: ReadonlyArray<{ id: string; label: string; Icon: LucideIcon }> }) {
  return <nav aria-label="Ir para capítulo" className="chapter-links">{chapters.map(({id,label,Icon}) =>
    <button key={id} type="button" onClick={() => {
      const chapter = document.getElementById(id);
      chapter?.focus({preventScroll:true});
      chapter?.scrollIntoView({block:'start'});
    }}><Icon size={15} aria-hidden="true"/>{label}</button>)}</nav>;
}
