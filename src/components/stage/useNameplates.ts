import {useLayoutEffect,type RefObject} from 'react'
import {placeImpacts} from './impactLayout'
import {placeNames} from './nameplateLayout'


const chromeSelector='.initiative-rail,.table-masthead,.hud-dock-shell'

// Measure only mounted labels. Fog, private names and the GM's visibility
// preference have already been applied before this point.
function arrange(grid:HTMLElement,viewport:HTMLElement){
  const view=viewport.getBoundingClientRect(), origin=grid.getBoundingClientRect()
  const left=view.left-origin.left-grid.clientLeft+5, top=view.top-origin.top-grid.clientTop+5
  const bounds={left,top,right:left+view.width-10,bottom:top+view.height-10}
  const plates=Array.from(grid.querySelectorAll<HTMLElement>('.map-miniature > .map-label'),label=>{
    const token=label.parentElement!
    const rect=token.getBoundingClientRect(), size=rect.width
    const impact=token.querySelector<HTMLElement>(':scope > .v-impact-list')
    const lanes=Array.from(impact?.children??[]) as HTMLElement[]
    return {label,id:token.dataset.voiceAnchor!,size,priority:Number(label.dataset.rank),
      x:rect.left+size/2-origin.left-grid.clientLeft,y:rect.top-origin.top-grid.clientTop,
      width:label.offsetWidth,height:label.offsetHeight,impact,
      // Account for wrapped notes and partial absorption, including after font loading.
      lift:(lanes.at(-1)?.offsetHeight??0)+3,
      rise:lanes.reduce((sum,l)=>sum+l.offsetHeight,0)+27,
      half:Math.max(0,...lanes.map(l=>l.offsetWidth/2))}
  })
  const placed=placeNames(plates,bounds)
  const hud=plates.some(p=>p.impact)?Array.from(document.querySelectorAll(chromeSelector),node=>{
    const rect=node.getBoundingClientRect()
    return {left:rect.left-origin.left-grid.clientLeft,right:rect.right-origin.left-grid.clientLeft,
      top:rect.top-origin.top-grid.clientTop,bottom:rect.bottom-origin.top-grid.clientTop}
  }):[]
  const impacts=placeImpacts(plates,placed,bounds,hud)
  for(const p of plates){
    const pos=placed.get(p.id)
    const dx=pos?pos.left+p.width/2-p.x:0
    const dy=pos?pos.top-p.y:-p.height-2
    p.label.style.translate=dx+'px '+dy+'px'
    p.label.style.setProperty('--pin',Math.max(4,Math.min(p.width-4,p.width/2-dx))+'px')
    p.label.dataset.below=String(dy>=0)
    if(!p.impact)continue
    p.impact.style.setProperty('--impact-lift',p.lift+'px')
    const spot=impacts.get(p.id)
    if(!spot){
      p.impact.style.removeProperty('translate')
      p.impact.removeAttribute('data-leader')
      continue
    }
    const dxValue=spot.x-p.x,dyValue=spot.y-p.y
    p.impact.style.translate=dxValue+'px '+(dyValue+21)+'px'
    const start=spot.side?3-p.rise/2:spot.below?-p.rise:0
    const end=spot.side?p.size/2:spot.below?p.size+5:-4
    const vertical=end-dyValue-start
    const inset=spot.side?Math.sign(dxValue)*(p.half+2):0
    const length=Math.hypot(dxValue-inset,vertical)-(spot.side?p.size/2:0)
    const guide=spot.side||length>50||Math.abs(dxValue)>p.size*.35
    p.impact.toggleAttribute('data-leader',guide)
    if(guide){
      p.impact.style.setProperty('--lead-left',-inset+'px')
      p.impact.style.setProperty('--lead-start',start+'px')
      p.impact.style.setProperty('--lead-length',length+'px')
      p.impact.style.setProperty('--lead-turn',Math.atan2(dxValue,vertical)+'rad')
    }
  }
}

export function useNameplates(grid:RefObject<HTMLDivElement>,viewport:RefObject<HTMLDivElement>,scene?:string){
  useLayoutEffect(()=>{
    const el=grid.current,view=viewport.current,frame=el?.parentElement
    if(!el||!view||!frame)return
    const draw=()=>arrange(el,view)
    const sizes=new ResizeObserver(draw)
    const positions=new MutationObserver(draw)
    const watch=()=>{
      positions.disconnect()
      sizes.disconnect()
      sizes.observe(view)
      if(el.querySelector('.v-impact-list'))document.querySelectorAll(chromeSelector).forEach(node=>sizes.observe(node))
      positions.observe(frame,{attributeFilter:['style']})
      el.querySelectorAll('.map-label,.v-impact-lane').forEach(node=>{
        sizes.observe(node)
        if(node.matches('.map-label')){
          positions.observe(node.parentElement!,{attributeFilter:['style']})
          positions.observe(node,{attributeFilter:['data-rank']})
        }
      })
      draw()
    }
    const roster=new MutationObserver(records=>{
      if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>
        n instanceof HTMLElement && n.matches('.map-miniature,.v-impact-list,.v-impact-lane'))))watch()
    })
    roster.observe(el,{subtree:true,childList:true})
    // Camera and miniature transitions also move between React updates.
    const moving=new Set<Animation>()
    let tick=0
    const follow=()=>{
      draw()
      for(const a of moving)if(a.playState!=='running')moving.delete(a)
      tick=moving.size?requestAnimationFrame(follow):0
    }
    const track=(event:TransitionEvent)=>{
      const target=event.target
      if(!(target instanceof HTMLElement) || (target!==frame&&!target.matches('.map-miniature')))return
      if(!['left','top','transform','scale'].includes(event.propertyName))return
      for(const a of target.getAnimations())if(a instanceof CSSTransition)moving.add(a)
      if(!tick)tick=requestAnimationFrame(follow)
    }
    frame.addEventListener('transitionrun',track)
    watch()
    return ()=>{
      sizes.disconnect()
      positions.disconnect()
      roster.disconnect()
      frame.removeEventListener('transitionrun',track)
      cancelAnimationFrame(tick)
    }
  },[grid,viewport,scene])
}
