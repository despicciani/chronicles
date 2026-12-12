export interface Plate {
  id:string
  x:number // centre of miniature
  y:number // top of miniature
  size:number
  width:number
  height:number
  priority:number
}
interface Box {left:number; right:number; top:number; bottom:number}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max))

// Keep the anchor over its own miniature. Adjacent labels can share a line by
// growing away from each other. Crowded rows use the next free level.
export function placeNames(items:Plate[],bounds:Box){
  const visible=items.filter(p=>p.x+p.size/2>bounds.left && p.x-p.size/2<bounds.right &&
    p.y+p.size>bounds.top && p.y<bounds.bottom)
  const occupied:Box[]=visible.map(p=>({left:p.x-p.size*.45,right:p.x+p.size*.45,top:p.y+2,bottom:p.y+p.size-1}))
  const positions=new Map<string,{left:number;top:number}>()
  for(const p of visible.sort((a,b)=>b.priority-a.priority||a.y-b.y||a.x-b.x)){
    if(!p.width)continue
    const w=p.width,h=p.height
    const neighbours=visible.filter(q=>q!==p && Math.abs(q.y-p.y)<h+2)
    const before=Math.max(-Infinity,...neighbours.filter(q=>q.x<p.x).map(q=>(q.x+p.x)/2+2))
    const after=Math.min(Infinity,...neighbours.filter(q=>q.x>p.x).map(q=>(q.x+p.x)/2-2))
    let best=Infinity, left=clamp(p.x-w/2,bounds.left,bounds.right-w), top=clamp(p.y-h-2,bounds.top,bounds.bottom-h)
    for(const offset of [0,1,2,-1,-2,3,-3]){
      const y=offset>=0?p.y-h-2-offset*(h+3):p.y+p.size+13+(-offset-1)*(h+3)
      if(y<bounds.top||y+h>bounds.bottom)continue
      const obstacles=occupied.filter(o=>o.top<y+h+1&&o.bottom>y-1&&o.right>p.x-w-4&&o.left<p.x+w+4)
      for(const candidate of [p.x-w/2,before,after-w,...obstacles.flatMap(o=>[o.right+4,o.left-w-4])]){
        if(!Number.isFinite(candidate))continue
        const x=clamp(candidate,bounds.left,bounds.right-w)
        if(x>p.x+2||x+w<p.x-2)continue
        const overlap=obstacles.reduce((n,o)=>n+Math.max(0,Math.min(o.right+2,x+w)-Math.max(o.left-2,x)),0)
        const spill=Math.max(0,before-x)+Math.max(0,x+w-after)
        const score=overlap*1000+Math.abs(offset)*120+(offset<0?60:0)+Math.abs(x+w/2-p.x)+spill*2
        if(score<best){best=score;left=x;top=y}
      }
      if(best<120)break
    }
    positions.set(p.id,{left,top})
    occupied.push({left,right:left+w,top,bottom:top+h})
  }
  return positions
}
