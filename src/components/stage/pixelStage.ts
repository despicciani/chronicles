import {castSpell,schoolFor,spellColor,spellImpact} from './spellStage';
import {drawMelee,meleeStep} from './meleeStage';
import {partyLook,trimColors,validLook} from '../../shared/strikeHero';
import {drawPartyHero,partySprites} from './partySprites';
import {costume} from './strikeCostumes';
import {drawOpponent,foeWeight} from './strikeOpponents';
import {foeLabels} from '../../shared/strikeFoe';
import {paintLandscape,paintFooting} from './strikeLandscape';
import {strikePose,STRIKE_IMPACT} from '../../shared/strikeTiming';
import {drawShot,outfit} from './shotStage';
import type {PixelStrikeCue} from '../../shared/types';

// Five bands of sky, disc, cloud, ridge and masonry.
const skies={
  none:['#171831','#232040','#323358','#52405f','#965061','#ffdf9d','#906477','#342640','#191831'],
  dawn:['#51416a','#9c5981','#df7777','#ffb17a','#ffcd96','#fff1cb','#ffc3a3','#8f5062','#382646'],
  day:['#305686','#4376aa','#58a0c4','#83bdd1','#addacb','#fff8c2','#cbe7de','#55758b','#293959'],
  dusk:['#2e274f','#543460','#994074','#d26455','#fd9e4e','#ffdf94','#eda68c','#643255','#231a3a'],
  night:['#090e27','#131941','#212557','#2f3972','#4e5983','#caeafa','#646c98','#272947','#12152e'],
  bloodmoon:['#230f27','#49142f','#68172a','#9d292c','#ba4537','#ff754b','#c04747','#5e2835','#210e22'],
  toxic:['#111f2e','#1b3738','#2f5944','#678147','#abc75f','#e8ff99','#96ae5b','#344a35','#102730'],
};
const knight=[
  '....rrr......',
  '...rRRrr.....',
  '..rR..r......',
  '....#sss#....',
  '...#shhhss#..',
  '...#bsshhhh#.',
  '...#bb#####..',
  '...#bss#yy#..',
  '....#bs#s##..',
  '..#rryyyy#...',
  '.#rR#hhss##..',
  '.#r#hssbbs#..',
  '#rR#bs#ssb#..',
  '#Rr#bb#yyy#..',
  'RrR###sb#b#..',
  'rR.#bs##bs#..',
  'R..#bb#.#bb#.',
  '..#####.####.',
];
const mage=[
  '....ss.......',
  '...sbsb......',
  '..sb..bs.....',
  '..b...bss....',
  '.....bsssb...',
  '....bssshsb..',
  '..bbyyyyyyyb.',
  'bsssssssssssh',
  '...b###yy#...',
  '...b#b####...',
  '..bbyyysb....',
  '..bsb#bbsbh..',
  '.bsbb#ybb##..',
  '.bbbsbyssb...',
  'bRbsbbybbsb..',
  'Rbsbbbybbsb..',
  'bsbyyyyyyybb.',
  'b#bbb###bbb#.',
];
const wraith=[
  '..s......s...',
  '..bs....sb...',
  '..#sb##bs#...',
  '...#ssbs#....',
  '..#sbsbbs#...',
  '.#sbb##bb#...',
  '.#b#yy##b#...',
  '..#b###b#....',
  '..##rrr##....',
  '.#sbbyssb#...',
  '.#bsbbbsb#r..',
  '.#bbb#bb#rr..',
  '.##bb#bb#rRr.',
  '..#yyybb#Rr..',
  '..#bb#bsb#rr.',
  '..#b#.#bb#..r',
  '.#bb#.#bb#...',
  '.####.####...',
];

export function paintStrike(ctx:CanvasRenderingContext2D,ms:number,cue:PixelStrikeCue){
  const t=strikePose(ms);
  // Double resolution retains square pixels while allowing half-step inbetweens.
  const step=(x:number)=>Math.round(x*2)/2;
  const tween=(a:number,b:number)=>{
    const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const p=(x:number,y:number,w:number,h:number,c:string)=>{
    ctx.fillStyle=c;ctx.fillRect(step(x),step(y),w,h);
  };
  const line=(x:number,y:number,u:number,v:number,c:string)=>{
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
    for(let i=0;i<=n;i++)p(x+(u-x)*i/n,y+(v-y)*i/n,1,1,c);
  };
  const {ranged,kind,shot}=cue;
  const ice=kind==='frost', fire=kind==='fireball', shock=kind==='lightning';
  const school=schoolFor(kind);
  const accent=school?spellColor(school):shot&&kind==='arrow'?'#ffbd68':fire?'#ff702e':
    ice?'#74efff':shock?'#c1a1ff':ranged?'#50e6fc':cue.heroLook==='azar'?'#ff5263':'#ffbb50';
  const ink='#100d1c',light='#fff4cb';
  const elapsed=t-570;
  const hit=elapsed>=0;
  const recoil=tween(630,925);
  const windup=tween(20,255);
  const charge=ranged?tween(185,310):tween(235,570);
  const settle=tween(790,1390);
  const thrust=tween(205,310)-settle;
  const crouch=ranged?tween(20,185)-tween(185,310):windup-tween(250,430);
  const contact=ms-STRIKE_IMPACT;
  const shake=hit&&contact<170?step(Math.sin(contact/15)*2*(1-contact/170)):0;
  ctx.save();
  ctx.scale(ctx.canvas.width/112,ctx.canvas.height/52);
  p(0,0,112,52,ink);
  const pan=tween(155,680)-tween(870,1600);
  ctx.translate(-step(4*pan),0);
  ctx.translate(shake,0);
  const phase=cue.timeOfDay||'none';
  const sky=skies[phase]||skies.none;
  const snow=cue.weather==='snow', wet=cue.weather==='rain';
  const night=['night','bloodmoon','none'].includes(phase);
  for(let i=0;i<5;i++)p(-3,i*8,124,9,sky[i]);
  if(night)for(let i=0;i<25;i++)p((i*47)%111,i*13%28,1,1,Math.sin(ms/140+i)>.6?light:'#967997');
  const orbit=phase==='dawn'||phase==='dusk'?21:12;
  const radius=phase==='bloodmoon'?11:phase==='day'?6:8;
  for(let y=-radius;y<=radius;y++){
    const d=Math.round(Math.sqrt(radius*radius-y*y));
    p(58-d,orbit+y,2*d+1,1,y>4?sky[6]:sky[5]);
    if(phase==='night'&&y<4){
      const shade=Math.round(Math.sqrt(Math.max(0,49-(y+3)**2)));
      p(61-shade,orbit+y,2*shade+1,1,sky[1]);
    }
  }
  for(let i=0;i<9;i++)p(((i*61+ms/120)%138)-23,9+i*17%18,10+i%4*4,1,sky[6]);
  ctx.translate(step(3*pan),0);
  for(let x=-4;x<118;x++){
    const h=4+Math.round(4*Math.sin(x*.21)+2*Math.cos(x*.32));
    p(x,33-h,1,13+h,sky[7]);
    if(snow)p(x,33-h,1,1,'#cdcde6');
  }
  ctx.translate(-step(2*pan),0);
  const place=cue.place||'castle';
  paintLandscape(place,ms,p,line,sky,snow,phase==='day');
  if(cue.weather==='mist'){
    for(let i=0;i<8;i++){
      const start=(i*37+ms/(55+i*4))%190-65;
      p(start,21+i*3,54,5,'#bcc9eb36');
      p(start+9,19+i*3,32,2,'#e7e3fe28');
    }
  }
  ctx.translate(-step(pan),0);
  p(-3,42,124,10,'#100e1b');
  p(-3,42,124,1,snow?'#e7fbff':wet?'#73abdf':'#d39366');
  for(let i=0;i<16;i++)p(i*8,43,7,2,snow?'#9caddc':i%3?'#614050':'#49364b');
  for(let i=0;i<23;i++)p((i*43)%110,46+i%5,4,1,'#322337');
  paintFooting(place,p,ms);
  for(let i=0;i<40;i++){
    const x=i*53%118;
    if(snow){
      p(x+3*Math.sin(ms/320+i),((i*17+ms/(20+i%7))%43),1,1,i%3?'#c9dcff':'#ffffff');
    }else if(wet){
      const y=(i*17+ms/(6+i%3))%46;
      const dx=x-y*.2;
      if(y<41)line(dx,y,dx+1,y-3,'#98b9e298');
      else p(dx-1,43+i%5,3,1,'#91d8fb');
    }else if(cue.weather==='embers'){
      const y=43-((i*23+ms/(11+i%5))%46);
      p(x+Math.sin(i+ms/170)*3,y,1,i%3?1:2,i%2?'#ffb14a':'#ea512c');
    }
  }
  // Veil the set at foot level so silhouettes read against both snow and dark walls.
  for(let i=0;i<5;i++)p(-4,22+i*4,124,4,['#0a07110a','#0a071119','#0a071125','#0a071134','#0a071142'][i]);
  const suit=costume(cue,accent);
  const defender=validLook(cue.defenderLook)?cue.defenderLook:undefined;
  const targetSuit=defender?costume({...cue,heroLook:defender,heroTrim:cue.defenderTrim},accent):undefined;
  const sprite=(rows:string[],x:number,y:number,enemy:boolean)=>{
    const colors:Record<string,string>={'#':ink,r:enemy?'#582057':'#b63136',R:enemy?'#aa52ad':'#ff7350',b:enemy?'#483b6d':'#545375',s:enemy?'#9583ba':'#95a9c3',h:'#e5feff',y:enemy?'#ff5b5b':'#ffc14c'};
    if(enemy){
      const warm=place==='volcano'||place==='abyss'||place==='tavern'||phase==='bloodmoon';
      colors.s=warm?'#e9ae95':'#b6b6e4';
      colors.b=warm?'#603558':'#514577';
      colors.R=warm?'#f27358':'#c579cc';
      colors.y='#ff9277';
    }
    if(!enemy&&ranged)Object.assign(colors,{s:'#9c95d9',b:'#453473',y:accent,h:light,R:accent});
    // Head, torso, skirt, cape and feet have separate poses during anticipation and recovery.
    const lean=enemy?4*Math.sin(Math.PI*recoil)+1.5*(recoil-settle):
      ranged?2*thrust-2*crouch:3*(charge-settle)-2*crouch;
    const run=!enemy&&!ranged?Math.sin(charge*Math.PI):0;
    const squash=enemy?2*(tween(830,925)-tween(925,1190)):2*crouch;
    if(!enemy&&shot){const {rows:_,...palette}=outfit[shot];Object.assign(colors,palette,{y:'#ffd07a'});}
    if(!enemy&&suit)Object.assign(colors,suit.colors);
    if(enemy&&targetSuit)Object.assign(colors,targetSuit.colors);
    rows.forEach((row,j)=>[...row].forEach((pixel,i)=>{
      if(pixel==='.')return;
      const cloth=enemy&&!targetSuit?i>8&&j>9:i<4&&j>9;
      const foot=j>14&&!cloth;
      const phase=charge*9+(i>6?Math.PI:0);
      const stride=foot?run*Math.cos(phase)*3:0;
      const lift=foot?run*Math.min(0,Math.sin(phase))*3:0;
      const wave=cloth?(j-9)/8*(Math.sin(ms/108+j*.52)*2+(enemy?3*recoil:-5*run)):0;
      const dx=step(lean*(17-j)/17)+step(wave+stride);
      const dy=step((j<14?1:(17-j)/4)*squash+lift);
      const rim=enemy && pixel==='#' && (i===0||row[i-1]==='.') && j<15;
      p(x+(enemy&&targetSuit?12-i:i)+dx,y+j+dy,1,1,enemy&&hit&&elapsed<76?light:rim?(hit&&contact<280?accent:'#827398'):colors[pixel]);
    }));
  };
  const melee=ranged?undefined:cue.melee;
  const [dx,dy]=meleeStep(melee,tween);
  const ax=19+dx-3*crouch+charge*(ranged?3:28)-(ranged?2:7)*settle;
  const ay=24+dy-Math.sin(settle*Math.PI);
  const landing=tween(904,1120)-tween(1120,1390);
  const foe=!defender&&cue.foe&&Object.hasOwn(foeLabels,cue.foe)?cue.foe:'wraith';
  const weight=foeWeight(foe);
  const bx=69+(14*recoil-2*settle+landing)/weight;
  const by=24-6*Math.sin(recoil*Math.PI)/weight;
  for(const [x,y] of [[ax,ay],[bx,by]]){
    const lift=Math.max(0,24-y);
    p(x-2+lift,42,17-Math.round(2*lift),1,'#0c0818');
  }
  // Reflected light crosses the stones first, then breaks into ripples in rain.
  if(hit && contact<490){
    const travel=1-(1-contact/490)**3;
    ctx.globalAlpha=.72*(1-travel);
    for(let j=0;j<4;j++)p(67-12*travel+j*3,42+j*2,9+Math.round(22*travel)-j*3,1,j?accent:light);
    ctx.globalAlpha=1;
  }
  if(landing>0){
    for(const dir of [-1,1]){
      const x=88+dir*(6+15*tween(904,1390));
      p(x,42,Math.ceil(4*landing),1,wet?'#a4d9fe':snow?'#f0fbff':sky[6]);
      if(wet||snow)p(x-dir*2,42-landing*3,1,1,light);
    }
  }
  // Dust travels away from the leading foot, then falls back onto the stone.
  for(let i=0;i<10;i++){
    const u=(t-(i<5?(ranged?310:255):840)-i%5*21)/410;
    if(u<0||u>1)continue;
    p((i<5?21:85)+(i<5?-1:1)*u*(6+i%5*3),41-4*u*(1-u)*(2+i%4),u<.5?2:1,1,sky[6]);
  }
  const party=partyLook(cue.heroLook)?cue.heroLook:undefined;
  const arm=party?partySprites[party].arm:suit?.colors.s;
  if(party)drawPartyHero(party,p,ax,ay,ms,ranged?2*thrust-2*crouch:3*(charge-settle)-2*crouch,
    ranged?0:Math.sin(charge*Math.PI),2*crouch,trimColors(cue.heroTrim)[2]);
  else sprite(suit?.rows??(shot?outfit[shot].rows:ranged?mage:knight),ax,ay,false);
  if(partyLook(defender)){
    // Face the attacker. The lead foot stays planted during the brace and landing.
    const guard=tween(135,508)-tween(570,713);
    const flinch=tween(570,770)-tween(820,1120);
    const tilt=guard*.9-flinch*3+landing*.9;
    const dip=guard*.55+landing*1.6;
    const trim=trimColors(cue.defenderTrim);
    const mirror=(x:number,y:number,w:number,h:number,color:string)=>{
      p(bx+13-x-w,by+y,w,h,hit&&contact<62?light:color);
    };
    drawPartyHero(defender,mirror,0,0,ms+183,tilt,0,dip,trim[2]);
    const armX=bx+4.5-tilt,armY=by+9+dip;
    const handX=armX-2.5-guard*1.5,handY=armY+1.5-guard*4+flinch*2;
    const sleeve=partySprites[defender].arm;
    line(armX,armY,handX,handY,ink);
    line(armX,armY-.5,handX,handY-.5,hit&&contact<62?light:sleeve);
    p(handX,handY,1.5,1,trim[1]);p(handX,handY,1,.5,trim[2]);
  }else if(targetSuit)sprite(targetSuit.rows,bx,by,true);
  else if(foe==='wraith')sprite(wraith,bx,by,true);
  else drawOpponent(foe,bx,by,ms,recoil,landing,hit&&elapsed<76,accent,p);
  if(shot){
    drawShot(shot,t,ax,ay,p,line,tween,accent,arm,party==='prowler');
  }else if(!ranged){
    if(party==='azar'){
      const surge=tween(245,540)-tween(610,1020);
      for(let i=0;i<12;i++){
        const u=(i*.423+ms/720)%1;
        const xx=ax+6-u*(5+surge*15),yy=ay+3+i%8-u*5+Math.sin(t/112+i);
        p(xx,yy,1+surge*4,1,'#170d22');p(xx,yy,.5,.5,i%2?'#bd3656':'#ff8f6a');
      }
    }
    drawMelee(melee??'blade',t,ax,ay,p,line,tween,accent,arm);
  }else{
    const gripX=ax+10+4*thrust-2*crouch;
    const gripY=ay+11+thrust+crouch;
    line(ax+8,ay+11,gripX,gripY,ink);
    line(ax+8,ay+10,gripX,gripY-1,arm??suit?.colors.h??'#aa96df');
    const wind=Math.min(1,t/310);
    const innate=party==='azar'||party==='aurora'||party==='cezar';
    const castX=innate?gripX+4+thrust*3:gripX+4-6*crouch+6*thrust;
    const castY=innate?gripY-5+thrust:gripY-13+5*thrust;
    if(!innate&&t<480){
      const radius=3+wind*7;
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16+t/170;
        p(castX+Math.cos(a)*radius*.6,castY+Math.sin(a)*radius,1,1,i%4?accent+'99':light);
      }
    }
    if(innate){
      const palm=party==='azar'?'#4c3047':'#f0b785';
      line(gripX,gripY-1,gripX+1.5,gripY-2,palm);
      p(gripX+1,gripY-2,1.5,.5,light);
      if(t<560){
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8+t/130;
          const r=(party==='cezar'?2+Math.sin(i*4+t/92):2.8)*(1+wind*.44);
          const color=party==='azar'?i%3?'#372040':'#ff7867':party==='aurora'?'#ffdb77':'#63eca88c';
          p(castX+Math.cos(a)*r,castY+Math.sin(a)*r,i%3?1:.5,1,color);
        }
        if(party==='aurora'){p(castX,castY-3,.5,6,light);p(castX-2,castY,4,.5,light);}
        else if(party==='azar'){p(castX-2,castY-1,4,2,ink);p(castX-.5,castY-1,1,2,'#ff513a');}
        else p(castX-1,castY-1,2,2,'#d3ff93');
      }
    }else{
    line(gripX-1,gripY+5,castX,castY,'#ae8255');
    line(gripX-1,gripY+4,castX-1,castY,'#62436c');
    line(castX-4,castY-3,castX,castY+3,'#ffdc93');
    line(castX+4,castY-3,castX,castY+3,'#ffdc93');
    p(castX-1,castY-2,3,3,accent);
    }
    if(!hit&&school)castSpell(school,t,castX,castY,p,line);
    else if(!hit){
      if(t<360){
        for(let i=0;i<14;i++){
          const a=i*2.4+t/130;
          const radius=14-wind*10+i%3;
          p(castX+Math.cos(a)*radius,castY+Math.sin(a)*radius,1,1,i%3?accent:light);
        }
      }
      const u=Math.max(0,Math.min(1,(t-310)/260));
      if(shock && u>0){
        // A branching discharge follows the lead point instead of a round bolt.
        let x=castX,y=castY;
        for(let j=1;j<=12;j++){
          const v=j/12*u;
          const nx=castX+(73-castX)*v;
          const ny=castY+(30-castY)*v+Math.sin(Math.PI*v)*Math.sin(j*7.9+Math.floor(ms/55))*4;
          line(x,y+1,nx,ny+1,accent);line(x,y,nx,ny,light);
          if(j%4===0)line(x,y,x+4,y+(j===8?5:-5),accent);
          x=nx;y=ny;
        }
      }else if(ice && u>0){
        const x=castX+(73-castX)*u,y=castY+(30-castY)*u;
        const d=9*Math.min(1,u*5),lift=d*(castY-30)/(73-castX);
        for(let j=-2;j<=2;j++){
          line(x-d,y+lift+j,x,y,Math.abs(j)<1?light:accent);
          line(x-d,y+lift+j,x-d-4,y+lift+1,'#77bfe9');
        }
        for(let i=1;i<8;i++)p(x-d-i*1.8,y+lift+Math.sin(i*5+ms/85)*3,1,1,i%2?accent:light);
      }else for(let i=10;i>=0;i--){
        const q=Math.max(0,u-i*.045);
        const x=castX+(73-castX)*q;
        const y=castY+(30-castY)*q;
        const d=i<3?3:i<6?2:1;
        p(x-1,y-1,d,d,accent);
        if(i>1)p(x,y+Math.sin(t/65+i)*3-(fire?i*.5:0),1,1,fire?'#ffd569':accent);
        if(i===0){
          const r=Math.round(wind*3);
          p(x-r,y-1,r*2+1,3,accent);p(x-1,y-r,3,2*r+1,accent);
          p(x-1,y-1,3,3,light);
        }
      }
    }
  }
  ctx.globalAlpha=1;
  if(school){
    ctx.globalAlpha=Math.max(0,Math.min(1,(1280-contact)/220));
    spellImpact(school,contact,bx,by,p,line);
    ctx.globalAlpha=1;
  }
  else if(hit&&elapsed<680){
    const k=elapsed/680;
    if(((ranged&&!shot)||fire||ice||shock)&&k<.75){
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        const size=(1-(1-k)**3)*18;
        const x=72+Math.cos(a)*size,y=29+Math.sin(a)*size;
        if(fire){
          const h=1+Math.floor((1-k)*(i%4+2)*3);
          p(x,Math.min(40,y)-h,2,h,accent);p(x,Math.min(40,y)-2,1,2,light);
        }else if(ice){
          line(x,y,x+Math.cos(a)*5,y+Math.sin(a)*5,light);
          p(x,y,2,2,accent);
        }else if(!shock){
          p(x,y,2,2,accent);p(x+1,y,1,1,light);
        }
      }
    }
    if(contact<125){
      if(shock){
        line(79,0,68,18,accent);line(68,18,76,17,light);line(76,17,69,32,light);
      }
      line(58,41,81,17,light);line(63,22,78,39,accent);
      p(67,26,6,7,light);
    }
    for(let i=0;i<24;i++){
      const angle=i*2.4;
      const d=(1-(1-k)**3)*(9+i%7*4);
      const x=70+Math.cos(angle)*d,y=29+Math.sin(angle)*d+k*k*17;
      if(y>43||k>.55+i%6*.08)continue;
      line(x,y,x-Math.cos(angle)*(1-k)*5,y-Math.sin(angle)*(1-k)*5,i%3?accent:light);
    }
  }
  // Residue stays near the landing point, never covering the entire scene.
  if(!school&&contact>300 && contact<1300){
    const u=(contact-300)/1000;
    ctx.globalAlpha=Math.min(1,u*5,(1-u)*4);
    for(let i=0;i<9;i++){
      const x=76+i*3;
      if(fire){
        const flicker=(u*2.5+i*.37)%1;
        const h=1+Math.round((1-flicker)*(4+i%4));
        p(x,42-h,2,h,'#d74623');p(x+1,43-h,1,h-1,'#ffb632');
        p(x+Math.sin(u*12+i)*2,39-flicker*13,1,1,accent);
      }else if(ice){
        const h=Math.round((4+i%3*3)*Math.sin(Math.PI*Math.min(1,u*2))*(1-u));
        if(h>0){line(x,42,x+2,42-h,accent);line(x+1,42,x+3,42-h,light);}
        p(x,42,2,1,'#a5eeff');
      }else if(shock){
        const pulse=Math.floor(u*15);
        if((pulse+i)%4===0){
          const y=31+(i*7+pulse)%10;
          line(x,y,x+3,y-3,accent);line(x+3,y-3,x+2,y+1,light);
        }
      }else{
        const fall=(u+i*.11)%1;
        if(fall<.8)p(x+fall*5,41-12*(1-fall)**2,1,1,i%3?accent:light);
      }
    }
  }
  ctx.restore();
}
