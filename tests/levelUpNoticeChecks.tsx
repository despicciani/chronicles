import React, { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PlayerLevelUpNotice } from '../src/components/PlayerLevelUpNotice';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import { campaignFixture } from './fixtures';

export async function checkLevelUpNotice(check: (ok: boolean, label: string) => void) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const campaign = campaignFixture();
  const [a,b,c] = campaign.compendium.abilities;
  const hero = { ...campaign.characters[0], level: 2, knownAbilityIds: [a.id], classAbilityGrants: [a.id] };
  const render = (myCharacter: typeof hero, role: 'player' | 'gm' = 'player') => act(async () =>
    root.render(<StrictMode><CampaignBindingsProvider value={{ campaign, myCharacter, role } as CampaignContextValue}>
      <PlayerLevelUpNotice/></CampaignBindingsProvider></StrictMode>));
  try {
    await render(hero);
    check(!host.querySelector('aside'), 'joining with a leveled hero shows no stale announcement');
    const advanced = { ...hero, level: 5, knownAbilityIds: [a.id,b.id,c.id], classAbilityGrants: [a.id,b.id,c.id] };
    await render(advanced);
    const names = Array.from(host.querySelectorAll('dt'), node => node.textContent);
    check(names.join('|') === [b.name,c.name].join('|') && host.querySelector('dd')?.textContent === b.description,
      'a multi-level update shows each newly learned technique and its compendium description');
    await render({...advanced});
    await act(async () => host.querySelector('button')!.click());
    check(!host.querySelector('aside'), 'repeated snapshots do not duplicate a dismissed notice');
    await render({...advanced, level: 6});
    check(!!host.querySelector('aside') && !host.querySelector('dl'), 'a level without new techniques shows just the level');
    await render({...advanced,level:7});
    check(host.querySelector('.level-next')?.textContent?.includes('7')===true,'second advancement waits for the first');
    await render({...advanced,level:6});
    check(!host.querySelector('.level-next')&&!!host.querySelector('aside'),'undo discards the revoked level only');
    await render(advanced);
    check(!host.querySelector('aside'),'full undo leaves no stale level notice');
    await render({...advanced,level:6});
    await render({...advanced, id: 'other'});
    check(!host.querySelector('aside'), 'changing controlled hero clears the previous notice');
    await render(hero, 'gm');
    await render(advanced, 'gm');
    check(!host.querySelector('aside'), 'the player announcement is private to the player view');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}
