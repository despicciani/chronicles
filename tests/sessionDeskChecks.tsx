import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { CheckPortraits } from '../src/components/CheckPortraits';
import { SoundboardModal } from '../src/components/SoundboardModal';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import { MusicBlend } from '../src/utils/musicBlend';
import { soundEngine } from '../src/utils/soundEngine';
import { campaignFixture } from './fixtures';

export async function checkSessionDesk(check: (ok: boolean, label: string) => void) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const campaign = campaignFixture();
  const heroes = ['Aurora','Azar'].map((name,i)=>({...campaign.characters[0], id:'hero'+i, name, portraitUrl:''}));
  const results = [{characterId:heroes[1].id, characterName:'Azar', total:17, d20:14, playerColor:'#ddd', passed:true}];
  const played: string[] = [];
  const render = (node: React.ReactNode, role = 'gm') => act(async () => root.render(<CampaignBindingsProvider value={{
    campaign, role, activeAmbientName:'Marcha das Cinzas', resolveAssetUrl:(url?: string)=>url || '',
    triggerSound:(event: {presetKey:string})=>played.push(event.presetKey),
  } as unknown as CampaignContextValue}>{node}</CampaignBindingsProvider>));
  const mapVolume = soundEngine.getMapVolume();
  try {
    for (const reveal of [false,true]) {
      await render(<CheckPortraits heroes={heroes} results={results} testLabel={()=> 'Atletismo'} revealOutcome={reveal}/>);
      check(host.querySelectorAll('li')[0].dataset.state === 'pending' && host.querySelectorAll('li')[1].dataset.state === (reveal ? 'pass':'rolled')
        && host.querySelector('b.check-die')?.textContent === '17', reveal ? 'roll settles beside its hero without reordering the group' : 'a hidden difficulty conceals the portrait verdict');
    }
    await render(<SoundboardModal onClose={()=>{}}/>);
    const key = host.querySelector<HTMLButtonElement>('.quick-foley button')!;
    await act(async ()=>key.click());
    check(played.join() === 'doors', 'door shortcut broadcasts one knock effect');
    const store='chronicles:foley:'+campaign.id;
    // The Chromium harness uses an opaque data: origin.
    const original=Object.getOwnPropertyDescriptor(window,'localStorage')!;
    const saved=new Map<string,string>();
    Object.defineProperty(window,'localStorage',{configurable:true,value:{
      getItem:(key:string)=>saved.get(key)??null,setItem:(key:string,value:string)=>saved.set(key,value)
    }});
    try {
      const star=(id:string)=>host.querySelector<HTMLButtonElement>('.rack-pair [data-pad='+id+'] + button')!;
      await act(async()=>star('door').click());
      await act(async()=>star('heal').click());
      check(star('roar').disabled && played.join()==='doors','editing six favorites sends no sounds and limits additional picks');
      await render(null);
      await render(<SoundboardModal onClose={()=>{}}/>);
      check(!!host.querySelector('.quick-foley [data-pad=heal]'),'sound favorites survive reopening');
      await render(null);
      localStorage.setItem(store,JSON.stringify(['heal','unknown','heal']));
      await render(<SoundboardModal onClose={()=>{}}/>);
      check(host.querySelectorAll('.quick-foley button').length===1 && star('heal').disabled,'ignore duplicates and keep one playable sound');
      await render(null);
      localStorage.setItem(store,'{invalid');
      await render(<SoundboardModal onClose={()=>{}}/>);
      check(host.querySelectorAll('.quick-foley button').length===4,'invalid stored effects restore default shortcuts');
    } finally {
      Object.defineProperty(window,'localStorage',original);
    }
    await render(<SoundboardModal onClose={()=>{}}/>, 'player');
    check(!host.querySelector('.quick-foley') && host.querySelectorAll('.mixer-channels input').length === 3, 'players can mix three local channels without GM effect controls');
    const mix=new MusicBlend();
    const makeVoice=()=>{
      const state={level:0,stops:0};
      return {state,volume:(level:number,covered:boolean)=>{state.level=covered?0:level},stop:()=>{state.stops++}};
    };
    const old=makeVoice(),next=makeVoice(),last=makeVoice();
    let failures=0,completions=0;
    const fail=()=>{failures++};
    mix.mix(.46,false);
    mix.enter(old,0,Promise.resolve(),fail);
    await Promise.resolve();
    let release!:()=>void;
    mix.enter(next,1500,new Promise<void>(resolve=>{release=resolve}),fail);
    check(old.state.level===.46 && next.state.level===0 && mix.status().waiting,'old score keeps its level until new file is ready');
    mix.mix(.7,true);
    check(old.state.level===0 && next.state.level===0,'a scene covers both sides of the blend');
    mix.mix(.2,false);
    check(old.state.level===.2,'the most recent volume is restored after a scene');
    mix.fade(4000,()=>completions++);
    mix.enter(last,0,Promise.resolve(),fail);
    release();
    await Promise.resolve();
    check(old.state.stops===1 && next.state.stops===1 && last.state.level===.2 && completions===0,'a late load cannot revive a superseded transition');
    mix.enter(makeVoice(),1500,Promise.reject(new Error('unavailable')),fail);
    await Promise.resolve();
    check(last.state.stops===1 && failures===1 && !mix.status().waiting,'failure releases pending decoders and clears the timer');
    const play = HTMLMediaElement.prototype.play;
    const pause = HTMLMediaElement.prototype.pause;
    const muted = soundEngine.getMuted();
    let starts = 0;
    try {
      const audio: HTMLMediaElement[] = [];
      HTMLMediaElement.prototype.play = async function(this: HTMLMediaElement) { starts++; audio.push(this); };
      HTMLMediaElement.prototype.pause = () => {};
      soundEngine.setMuted(false);
      soundEngine.playCustomUrl('about:blank',true);
      soundEngine.setMuted(true);
      soundEngine.setMuted(false);
      check(starts === 1, 'unmuting leaves a paused audio element paused');
      const endScene = soundEngine.playScene('about:blank',()=>{});
      audio[1].dispatchEvent(new Event('playing'));
      check(audio[0].muted && audio[1].loop, 'scene music loops over the table soundtrack');
      soundEngine.setMuted(true);
      check(audio[1].volume===0, 'scene music respects local mute');
      soundEngine.setMuted(false);
      soundEngine.playCustomUrl('about:blank',true);
      check(audio[2].muted, 'a new table track remains silent during a scene');
      endScene();
      check(!audio[2].muted && starts===3, 'closing the scene restores the latest table track without restarting it');
      soundEngine.pushDomainMusic('about:blank#domain');
      audio[3].dispatchEvent(new Event('playing'));
      check(audio[2].muted && audio[3].loop,'domain covers a running table track');
      const closeScene=soundEngine.playScene('about:blank#scene',()=>{});
      audio[4].dispatchEvent(new Event('playing'));
      check(audio[3].muted && audio[2].muted,'scene takes priority over domain and room');
      closeScene();
      check(!audio[3].muted && audio[2].muted,'domain remains active when a scene ends');
      soundEngine.setMuted(true);
      check(audio[3].volume===0,'domain respects local mute');
      soundEngine.setMuted(false);
      soundEngine.popDomainMusic();
      check(!audio[2].muted && audio[2].currentTime===0 && starts===5,'return to same audio element without a restart');
    } finally {
      soundEngine.stopAmbient();
      soundEngine.setMuted(muted);
      HTMLMediaElement.prototype.play = play;
      HTMLMediaElement.prototype.pause = pause;
    }
    const music = soundEngine.getMusicVolume();
    soundEngine.setMapVolume(.17);
    check(soundEngine.getMusicVolume() === music && soundEngine.getMapVolume() === .17, 'adjusting spatial ambience leaves music gain independent');
  } finally {
    soundEngine.setMapVolume(mapVolume);
    await act(async ()=>root.unmount());
    host.remove();
  }
}
