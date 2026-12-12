import {useLayoutEffect} from 'react';
import './initiative-trace.css';

// Pair only mounted cards and miniatures in this window. No shared selection,
// camera command or campaign update is needed for a passing glance.
export function useInitiativeTrace(active:boolean,order:string,mapId?:string){
  useLayoutEffect(()=>{
    if(!active)return;
    let source:Element|null=null, peer:Element|null=null;
    const selector='[data-card-token],.map-miniature[data-voice-anchor]';
    const clear=()=>{
      peer?.removeAttribute('data-traced');
      source=peer=null;
    };
    function trace(event:Event){
      const item=event.target instanceof Element?event.target.closest<HTMLElement>(selector):null;
      if(item===source&&peer?.isConnected)return;
      clear();
      if(!item)return;
      const id=item.dataset.cardToken||item.dataset.voiceAnchor;
      if(!id)return;
      const other=item.dataset.cardToken?'data-voice-anchor':'data-card-token';
      peer=document.querySelector('['+other+'="'+CSS.escape(id)+'"]');
      if(peer){
        source=item;
        peer.setAttribute('data-traced','');
      }
    }
    function exit(event:MouseEvent|FocusEvent){
      if(source&&event.target instanceof Node&&source.contains(event.target)&&
        !(event.relatedTarget instanceof Node&&source.contains(event.relatedTarget)))clear();
    }
    document.addEventListener('pointerover',trace);
    document.addEventListener('pointerout',exit);
    document.addEventListener('focusin',trace);
    document.addEventListener('focusout',exit);
    window.addEventListener('blur',clear);
    return ()=>{
      clear();
      document.removeEventListener('pointerover',trace);
      document.removeEventListener('pointerout',exit);
      document.removeEventListener('focusin',trace);
      document.removeEventListener('focusout',exit);
      window.removeEventListener('blur',clear);
    };
  },[active,order,mapId]);
}
