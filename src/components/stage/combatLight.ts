type Pen = CanvasRenderingContext2D;

// All distances here are in grid cells. Keep the silhouette opaque and light only the air around it.
export function light(c: Pen, x: number, y: number, radius: number, color: string, strength: number) {
  c.save();
  c.globalAlpha *= strength;
  const g = c.createRadialGradient(x,y,0,x,y,radius);
  g.addColorStop(0,color);
  g.addColorStop(1,color+'00');
  c.fillStyle=g;
  c.fillRect(x-radius,y-radius,radius*2,radius*2);
  c.restore();
}

function shard(c: Pen, length: number, width: number) {
  for (const side of [-1,1]) {
    c.beginPath();
    c.moveTo(-length*.4,0);
    c.lineTo(0,width*side);
    c.lineTo(length,0);
    c.lineTo(.11*length,side*.08*width);
    c.fillStyle=side<0?'#eaffff':'#53abdb';
    c.fill();
  }
}

function flame(c: Pen, length: number, width: number, bend: number, color: string) {
  c.beginPath();
  c.moveTo(0,width);
  c.bezierCurveTo(-length*.45,width*.65,-length*.46,bend,-length,bend);
  c.bezierCurveTo(-length*.58,bend-width*.1,-length*.36,-width,0,-width);
  c.bezierCurveTo(width*1.6,-width,width*1.35,width,0,width);
  c.fillStyle=color;
  c.fill();
}

export function spellFlight(c: Pen, fire: boolean, time: number, seed: number, distance: number) {
  light(c,0,0,.56,fire?'#ff5a11':'#47c7ff',.7);
  c.globalCompositeOperation='source-over';
  const tail=Math.min(1.12,.15+distance);
  if (fire) {
    for (let i=-2;i<=2;i++) {
      c.save();
      c.translate(-.08,i*.056);
      const flicker=Math.sin(time*.031+seed+i*2);
      flame(c,tail*(.91-.18*Math.abs(i)+.10*flicker),.075,.065*flicker,i%2?'#ff8a18':'#dd3914');
      c.restore();
    }
    flame(c,tail*.7,.134,.03,'#ffb124');
    flame(c,tail*.42,.092,-.032,'#fff4c4');
  } else {
    for (const side of [-1,1]) {
      c.save();
      c.translate(-.23,side*.097);
      shard(c,.145,.035);
      c.restore();
    }
    c.translate(-.15,0);
    shard(c,.35,.09);
  }
  for(let i=0;i<12;i++){
    const u=(time*.003+i*.382)%1;
    c.globalAlpha=1-u;
    c.fillStyle=fire?'#ffcb60':'#c2edff';
    c.fillRect(-u*tail*1.3,Math.sin(i*9+seed)*(.12+.22*u),.026+.09*(1-u),.019);
  }
}

export function elementalBurst(c: Pen, kind: 'fireball'|'frost'|'lightning', t: number, seed: number) {
  const fade=1-t, spread=1-fade**3;
  light(c,0,0,.87,kind==='fireball'?'#ff6015':kind==='frost'?'#6adfff':'#8772ff',fade**2);
  light(c,0,0,.43,'#fffce3',Math.max(0,1-5*t));
  c.globalAlpha=Math.min(1,fade*1.65);
  if(kind==='fireball'){
    // Break the front into tongues that turn upwards as they cool.
    c.globalCompositeOperation='source-over';
    for(let i=0;i<11;i++){
      const a=seed+i*2.4;
      const x=Math.cos(a)*spread*(.39+i%4*.065);
      const y=Math.sin(a)*spread*.31-t*t*(.34+.1*(i%5));
      c.save();
      c.translate(x,y);
      c.rotate(Math.PI/2+Math.cos(a)*fade*1.17+.17*Math.sin(t*14+i));
      const h=(.21+.073*(i%4)+.085*Math.sin(13*t+i))*(1-t**3);
      const w=(.18+.045*Math.sin(i+seed))*fade;
      const bend=.12*Math.sin(i+seed+t*8);
      flame(c,h,w,bend,'#ce3516');
      flame(c,h*.78,w*.78,bend,'#ff8b20');
      flame(c,h*.46,w*.58,bend*.25,'#fff1ac');
      c.restore();
    }
    c.globalCompositeOperation='lighter';
    light(c,0,-.08,.55,'#ff9930',fade**2);
    c.fillStyle='#ffd27a';
    for(let i=0;i<18;i++){
      c.fillRect(Math.sin(i*7+seed)*spread*.83,Math.cos(i*2.4)*spread*.53-t*(.5+i%4*.19),.022,.048);
    }
  }else if(kind==='frost'){
    for(let i=0;i<13;i++){
      const a=seed+i*2.4;
      const d=spread*(.41+i%4*.125);
      c.save();
      c.translate(Math.cos(a)*d,Math.sin(a)*d+t*t*.46);
      c.rotate(a+t*(i%3-1)*1.8);
      shard(c,(.1+i%4*.062)*(1-t*.55),.025+i%3*.018);
      c.restore();
    }
  }else{
    // A second, shorter pulse follows the original paths.
    const pulse=Math.max(0,1-Math.abs(t-.37)*9);
    c.globalAlpha=fade*(.45+.55*Math.max(pulse,fade**5));
    c.lineJoin='bevel';
    for(let i=0;i<7;i++){
      c.save();
      c.rotate(seed+2.4*i);
      const reach=(.5+.19*(i%3))*(.56+.44*spread);
      c.beginPath();
      c.moveTo(0,0);
      for(let j=1;j<=6;j++){
        const x=reach*j/6, y=Math.sin(seed+i*7+j*4)*.1;
        c.lineTo(x,y);
        if(j===3){
          c.lineTo(x+.08,y+.15);c.lineTo(x+.21,y+.12);c.moveTo(x,y);
        }
      }
      c.lineWidth=.066*fade; c.strokeStyle='#6a71fe'; c.stroke();
      c.lineWidth=.02*fade; c.strokeStyle='#eeffff'; c.stroke();
      c.restore();
    }
  }
}

export function metalImpact(c: Pen, t: number, seed: number, block: boolean, arrow: boolean) {
  const fade=1-t, travel=1-fade**3;
  light(c,0,0,.52,block?'#91dcff':'#ff9341',fade**4);
  light(c,0,0,.21,'#fff8ca',fade**5);
  if(block){
    c.rotate(Math.PI);
    c.globalCompositeOperation='source-over';
  }
  c.globalAlpha=Math.min(1,fade*1.55);
  for(let i=0;i<(arrow?10:16);i++){
    const a=Math.sin(seed+2.4*i)*(block?1.43:arrow?.54:1.07);
    const speed=.34+.63*(.5+.5*Math.cos(i*17+seed));
    const d=travel*speed;
    c.save();
    c.translate(Math.cos(a)*d,Math.sin(a)*d);
    c.rotate(a);
    const w=(.009+.012*fade)*(block?.7:1);
    c.beginPath();
    c.moveTo(0,0);
    c.lineTo(-.04,-w);
    c.lineTo(-Math.min(d,.025+speed*.38*fade**2),0);
    c.lineTo(-.04,w);
    c.fillStyle=i%3===0?'#fffbe7':block?'#a0dfff':i%2?'#ffb342':'#ff7841';
    c.fill();
    c.restore();
  }
}
