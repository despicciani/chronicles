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
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(privateNotesPrefix)) continue;
    try {
      const tabs = JSON.parse(storage.getItem(key) ?? 'null');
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
