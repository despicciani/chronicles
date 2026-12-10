import React, {act} from 'react';
import { createRoot } from 'react-dom/client';
import { HeroRadar } from '../src/components/stage/HeroRadar';
import { SelectionFaces, TokenQuickActions } from '../src/components/stage/TokenCommands';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import { campaignFixture, tokenFixture } from './fixtures';

export async function checkMapControls(check:(ok:boolean,label:string)=>void) {
  const host=document.body.appendChild(document.createElement('div'));
  const root=createRoot(host);
  const campaign=campaignFixture();
  const hero={...campaign.characters[0],id:'hero',name:'Aurora',tokenMapId:'crypt'};
  const token=tokenFixture('aurora',{type:'character',referenceId:hero.id,name:hero.name});
  const current={...campaign.maps[0],id:'chapel',name:'Capela',tokens:[{...token,id:'old'}]};
  const other={...current,id:'crypt',name:'Cripta',tokens:[token]};
  const events:string[]=[];
  const render=(node:React.ReactNode)=>act(async()=>root.render(<CampaignBindingsProvider value={{
    resolveAssetUrl:(url?:string)=>url || '',
  } as CampaignContextValue}>{node}</CampaignBindingsProvider>));
  try {
    await render(<HeroRadar heroes={[hero]} maps={[other,current]} current={current} players={[]} follow
      focus={(...args)=>events.push(args.join('/'))} move={(...args)=>events.push(args.join('/'))}/>);
    check(host.querySelector('h4')!.textContent!.includes('Capela') && host.querySelectorAll('.radar-entry').length===1,
      'radar prioritizes the current map and lists each hero once');
    host.querySelector<HTMLButtonElement>('.radar-locate')!.click();
    host.querySelector<HTMLButtonElement>('.radar-destinations button')!.click();
    check(events.join(',')==='hero/crypt/aurora,hero/chapel','radar locates the transferred token and brings it to the named destination');
    await render(<TokenQuickActions onLocate={()=>events.push('local')}/>);
    host.querySelector('button')!.click();
    check(host.querySelectorAll('button').length===1 && events.at(-1)==='local','local focus remains available without GM camera or sheet access');
    await render(<TokenQuickActions onSheet={()=>events.push('sheet')} onLocate={()=>events.push('local')} onFocusTable={()=>events.push('table')}/>);
    host.querySelectorAll('button')[2].click();
    check(events.at(-1)==='table','table focus uses a separate command');
    await render(<SelectionFaces ids={['old','aurora']} heroes={[hero]} tokens={[...current.tokens,token]} onRemove={id=>events.push(id)}/>);
    host.querySelectorAll('button')[1].click();
    check(events.at(-1)==='aurora','removing a portrait identifies the exact miniature even with identical names');
  } finally {
    await act(async()=>root.unmount());
    host.remove();
  }
}
