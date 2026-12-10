import { X } from 'lucide-react';
import { AbilityIcon } from './AbilityIcon';
import { useEffect, useRef, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import { techniquesLearnedOnLevelUp } from '../shared/classProgression';
import type { Character, Compendium } from '../shared/types';
import { OrnateFrame } from './OrnateFrame';

export function PlayerLevelUpNotice() {
  const { campaign, role, myCharacter, serverUrl, resolveAssetUrl } = useCampaignFields('campaign', 'role', 'myCharacter', 'serverUrl', 'resolveAssetUrl');
  if (role !== 'player' || !myCharacter) return null;
  return <HeroNotice key={JSON.stringify([serverUrl, campaign.id, myCharacter.id])}
    hero={myCharacter} compendium={campaign.compendium} resolveAssetUrl={resolveAssetUrl}/>;
}

function HeroNotice({ hero, compendium, resolveAssetUrl }: { hero: Character; compendium: Compendium; resolveAssetUrl: (url: string) => string }) {
  const previous = useRef(hero);
  const [notices, setNotices] = useState<{level: number; techniques: ReturnType<typeof techniquesLearnedOnLevelUp>}[]>([]);
  useEffect(() => {
    const before = previous.current;
    previous.current = hero;
    if (hero.level <= before.level) return;
    const techniques = techniquesLearnedOnLevelUp(before, hero, compendium);
    setNotices(queue => [...queue, { level: hero.level, techniques }]);
  }, [hero, compendium]);

  const notice = notices[0];
  if (!notice) return null;
  return <aside aria-label="Avanço de nível" className="fixed right-3 top-16 z-[99] w-[23rem] max-w-[calc(100vw-1.5rem)]">
    <OrnateFrame key={notice.level} className="advancement-panel rpg-glass-panel rounded-lg p-4 shadow-2xl" accentColor="#d4ad5c">
      <div className="flex items-start gap-3">
        <span className="advancement-rank" aria-hidden="true">{notice.level}</span>
        <div className="min-w-0 flex-1" aria-live="polite">
          <h3 className="font-display text-amber-100">{hero.name} alcançou o nível {notice.level}!</h3>
          {notice.techniques.length > 0 && <>
            <p className="mt-2 text-xs text-amber-200">{notice.techniques.length === 1 ? 'Técnica aprendida' : 'Técnicas aprendidas'}</p>
            <dl className="max-h-[48vh] overflow-y-auto break-words">
              {notice.techniques.map(t => <div key={t.id} className="mt-2">
                <dt className="font-display text-sm text-[#f0dfbd]"><AbilityIcon resolveAssetUrl={resolveAssetUrl} ability={compendium.abilities.find(ability => ability.id === t.id) || t}/>{t.name}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#d4c9b8]">{t.description}</dd>
              </div>)}
            </dl>
          </>}
        </div>
        <button type="button" aria-label="Fechar aviso de nível" className="rpg-card p-1.5 shrink-0"
          onClick={() => setNotices(queue => queue.slice(1))}><X size={15}/></button>
      </div>
    </OrnateFrame>
  </aside>;
}
