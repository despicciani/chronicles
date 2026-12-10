export function grantsCounterspell(ability: { id: string; name: string; counterspellReaction?: boolean }) {
  return ability.counterspellReaction ?? (ability.id === 'dnd-mag-contramagica' || ability.id === 'counterspell' || /contram[aá]gica|counterspell/i.test(ability.name));
}
