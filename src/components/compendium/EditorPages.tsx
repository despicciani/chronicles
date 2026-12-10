import { Children, useState, type ReactElement, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface PageProps {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}

export function EditorPage({ title, icon: Icon, children }: PageProps) {
  return <section className="editor-leaf" aria-label={title}>
    <h4><Icon size={18} aria-hidden="true"/>{title}</h4>
    {children}
  </section>;
}

export function EditorPages({ children }: { children: ReactElement<PageProps>[] }) {
  const [index, select] = useState(0);
  const pages = Children.toArray(children) as ReactElement<PageProps>[];
  return <div className="editor-pages">
    <nav aria-label="Seções da entrada">{pages.map(({ props }, i) =>
      <button key={props.title} type="button" aria-current={i === index ? 'page' : undefined}
        onClick={() => select(i)}><props.icon size={15} aria-hidden="true"/>{props.title}</button>)}</nav>
    {pages[index]}
  </div>;
}
