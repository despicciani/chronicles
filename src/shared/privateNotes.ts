import {mirrorPrefix} from './notebookRecovery';

export const privateNotesPrefix = 'chronicle_player_private_notes_v1:';

interface ArchivedNote {
  key: string;
  index: number;
  title: string;
  content: string;
  updatedAt: number;
}

export function readLocalNotes(storage: Pick<Storage, 'length' | 'key' | 'getItem'>) {
  const notes: ArchivedNote[] = [];
  let unreadable = 0;
  const keys=new Set<string>();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if(key?.startsWith(privateNotesPrefix))keys.add(key);
    if(key?.startsWith(mirrorPrefix+privateNotesPrefix))keys.add(key.slice(mirrorPrefix.length));
  }
  for(const key of keys){
    try {
      const raw=storage.getItem(key);
      let tabs;
      try{tabs=JSON.parse(raw??'null');}catch{/* Try the mirror below. */}
      if(!Array.isArray(tabs)){
        tabs=JSON.parse(storage.getItem(mirrorPrefix+key)??'null');
      }
      if (!Array.isArray(tabs)) { unreadable++; continue; }
      tabs.forEach((tab, index) => {
        if (typeof tab?.content !== 'string') { unreadable++; return; }
        notes.push({ key, index, content: tab.content, title: typeof tab.title === 'string' && tab.title.trim()
          ? tab.title : `Nota ${index + 1}`, updatedAt: Number.isFinite(tab.updatedAt) ? tab.updatedAt : 0 });
      });
    } catch { unreadable++; }
  }
  notes.sort((a, b) => b.updatedAt - a.updatedAt);
  return { notes, unreadable };
}
