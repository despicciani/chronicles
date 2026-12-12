import type {MapThemePreset} from '../../shared/types';

type Paint=(x:number,y:number,w:number,h:number,color:string)=>void;
type Line=(x:number,y:number,u:number,v:number,color:string)=>void;

// Logical stage is 112 × 52. Keep the middle third low contrast behind the actors.
export function paintLandscape(place:MapThemePreset,ms:number,p:Paint,line:Line,sky:string[],snow:boolean,day:boolean){
  const stone=sky[8],haze=sky[7],ink='#100e1b';
  const {sin,cos,round,abs}=Math;
  const spark=(x:number,y:number,c:string)=>{
    p(x-1,y,3,1,c+'55');p(x,y-1,1,3,c+'66');p(x,y,1,1,c);
  };
  const flag=(x:number,y:number,c:string)=>{
    p(x,y,1,12,stone);p(x,y,1,1,'#ffe4a6');
    for(let i=1;i<10;i++){
      const top=y+1+round(sin(i*.6-ms/204));
      p(x+i,top,1,5-round(i*.35),c);p(x+i,top,1,1,'#ffc069');
    }
  };
  const lantern=(x:number,y:number,c:string)=>{
    p(x-2,y,5,5,ink);p(x-1,y+1,3,3,c);
    p(x,y+1,1,2,'#fff6ca');p(x,y+5,1,2,'#c3874c');
    p(x-4,y-1,9,7,c+'18');
    if(sin(ms/90+x)>.15)p(x-2,y+2,5,1,c+'9c');
  };
  const ripple=(base:number,c:string)=>{
    for(let i=0;i<38;i++){
      const x=((i*29+ms/(80+i%7*14))%136)-12;
      p(x,base+(i*7)%10,2+i%6,1,c);
    }
  };
  const arch=(x:number,y:number,w:number,color:string)=>{
    for(let i=-w;i<=w;i++){
      const h=round(abs(i)*.56+Math.pow(abs(i)/w,5)*w*.65);
      p(x+i,y+h,1,1+round(abs(i)/w*2),color);
    }
    for(const side of [-1,1])p(x+w*side,y+round(w*1.2),1,35,color);
  };
  if(place==='crypt'||place==='sanctuary'){
    const holy=place==='sanctuary';
    const masonry=holy?'#28243b':'#161729';
    for(let x=-4;x<120;x++){
      const offset=abs(((x+17)%24)-12);
      const roof=round(3+offset*.55+Math.pow(offset/10,5)*8);
      p(x,0,1,roof,masonry);
      if(offset>=10)p(x,0,1,42,masonry);
      else if(!holy)p(x,roof,1,42-roof,'#0a13376b');
    }
    for(let x=-5;x<124;x+=24){
      arch(x,3,10,holy?'#978165':'#433c53');
      arch(x,5,9,masonry);
      if(holy){
        for(let j=-2;j<=2;j++){
          const u=x+3*j,y=8+abs(j)*3;
          p(u-1,y,3,26,j%2?'#a0376499':'#208eaa99');
          p(u+1,y,1,26,masonry);
          line(u-1,y+4,u+1,y+6,'#efc787');
          line(u-1,y+8,u+1,y+6,'#efc787');
        }
        spark(x,8,'#ffe691');
      }else{
        for(let i=-1;i<2;i++)p(x+i*4,10+abs(i)*3,1,23,'#17182a');
        p(x-8,20,16,1,'#1d1a32');
      }
      p(x+10,13,4,29,masonry);p(x+10,15,1,22,'#47415a');
      for(const y of [13,15,35,37])p(x+9,y,6,1,holy?'#b68a5c':'#555064');
    }
    p(-4,35,124,8,'#191726');
    for(let i=0;i<32;i++){
      const x=i*29%117,y=37+i%5;
      if(x>29&&x<95&&i%3)continue;
      p(x,y-2,1,4,'#b68761');p(x,y-4,1,2,'#ffd486');
      p(x-1,y-4,3,2,'#ffa1463b');
      if(sin(ms/68+i*7)>.3)p(x,y-5,1,1,'#f99546');
    }
    if(!holy)for(const x of [7,31,79,103]){
      p(x,0,1,14,ink);for(let y=1;y<14;y+=3)p(x,y,1,1,'#8e7559');
      lantern(x,14,'#ffac44');
    }
  }else if(place==='tavern'){
    p(-4,0,124,43,'#371e24');
    for(let i=0;i<9;i++)p(-4,i*5,124,1,'#48262a');
    for(const x of [14,84]){
      p(x,6,16,19,ink);p(x+1,7,14,17,sky[2]);
      for(let j=0;j<14;j++)p(x+1+j,19-round(4*sin(j*.55)),1,10,stone);
      for(let i=0;i<7;i++)p(x+1+i*2,7,1,17,'#65353444');
      p(x+7,7,2,17,'#351b1f');p(x,14,16,1,'#351b1f');
    }
    for(const x of [1,34,76,112]){
      p(x,0,5,42,'#1c121b');p(x,0,1,42,'#724033');
      line(x,13,x+14,0,ink);line(x+1,14,x+15,0,ink);
    }
    for(const y of [5,13,21])p(40,y,34,2,'#1d1520');
    for(let i=0;i<13;i++){
      const x=41+i*7%31,y=12+i%2*8;
      p(x,y-3,2,4,i%3?'#53705b':'#b16e41');p(x,y-5,1,2,'#ab8b58');
    }
    p(46,16,22,19,'#542e28');p(48,18,18,16,'#25141e');
    for(let i=0;i<15;i++){
      const h=3+round(3*sin(ms/129+i)+2*cos(ms/80+i*3))+4;
      p(50+i,34-h,1,h,'#d84f28');p(50+i,34-round(h*.6),1,round(h*.6),'#ffc256');
    }
    for(const x of [4,31,68,96]){
      p(x,28,9,10,'#4d2924');p(x+1,27,7,12,'#703b29');
      for(const y of [29,35])p(x,y,9,1,'#241826');
      p(x+2,30,1,4,'#915234');
    }
    p(-5,33,126,10,'#28151e');p(-5,32,126,1,'#935135');
    for(const x of [9,41,72,105]){p(x,0,1,9,ink);lantern(x,9,'#ffb44c');}
    for(const dir of [-1,1]){
      line(57,8,57+dir*6,4,'#c8905c');line(57+dir*5,5,57+dir*5,2,'#c8905c');
      line(57+dir*2,6,57+dir*2,3,'#c8905c');
    }
    p(55,7,5,4,'#c8905c');p(56,9,3,5,'#ffce8b');p(57,12,1,2,ink);
  }else if(place==='forest'||place==='swamp'){
    const swamp=place==='swamp';
    const fir=(x:number,y:number,c:string)=>{
      p(x-1,y,2,42-y,c);
      for(let j=0;j<5;j++){
        const w=3+j;
        for(let k=0;k<w;k++){
          p(x-k,y+j*4+k,2*k+1,1,c);
          if(snow)p(x-k,y+j*4+k,1,1,'#bceffd');
        }
      }
    };
    for(let i=0;i<17;i++)fir(i*8-5,12+i*17%12,swamp?'#2a4848':'#27505a');
    for(const x of [1,11,27,42,70,83,98,111])fir(x,3+x*23%16,swamp?'#193333':'#173342');
    p(-5,32,126,11,swamp?'#1f4244':'#142631');
    if(swamp)ripple(32,'#387063');
    for(const [x,side] of [[5,1],[108,-1]]){
      for(let y=0;y<42;y++){
        const dx=x+round(3*sin(y*.15));
        p(dx-4,y,7+(y>36?3:0),1,'#0b1822');
        p(dx+side*3,y,1,1,'#31514a');
      }
      for(let i=0;i<28;i++){
        const y=round(11-i*.28+sin(i*.33));
        p(x+i*side,y,2,3,'#0b1822');
        if(i%4===1&&swamp)p(x+i*side,y,1,7+i%8,'#15302c');
        if(!swamp)p(x+i*side,0,1,y+2+i%3,'#0b1822');
      }
    }
    for(let i=0;i<26;i++){
      const x=i*43%119,y=40-i%4;
      for(let j=0;j<4;j++)line(x,y,x+j-2,y-(i+j)%4,'#315848');
      if(i%5===0){p(x,y-3,3,1,swamp?'#64cfc2':'#dd9068');p(x+1,y-2,1,2,'#ede0b5');}
    }
    for(let i=0;i<14;i++){
      const x=i*37%110+2*sin(ms/440+i),y=16+i*23%21+sin(ms/270+i*3);
      if(sin(ms/290+i*5)>.25)spark(x,y,swamp?'#9affa8':'#f9de87');
    }
  }else if(place==='ocean'){
    p(-5,25,126,17,'#173253');p(-5,25,126,1,sky[6]);
    ripple(27,'#38648a');
    for(let i=0;i<10;i++)p(51+sin(ms/350+i)*5,26+i,2+i%4,1,sky[6]);
    const sx=46+ms/560,sy=23+sin(ms/350);
    p(sx,sy,10,2,stone);p(sx+5,sy-8,1,9,stone);
    for(let j=0;j<6;j++)p(sx+4-j,sy-7+j,j+1,1,sky[5]);
    for(const [x,dir] of [[6,1],[106,-1]]){
      p(x,0,4,42,'#281c29');p(x,0,1,42,'#92634a');
      for(const d of [21,33])line(x+2,0,x+d*dir,38,'#281c29');
      for(let i=0;i<8;i++)line(x+round(i*2.3)*dir,4*i,x+round(i*3.4)*dir,4*i,'#60413c');
      for(let y=0;y<12;y++)p(x+2,y,dir*(28-y+round(2*sin(ms/270+y*.14))),1,y%5?'#ac856b':'#d4ad81');
      lantern(x+1,22,'#ffb843');
    }
    p(-4,37,124,2,'#352232');for(let i=0;i<12;i++)p(i*11,38,2,5,'#352232');
  }else if(place==='glacier'||place==='volcano'||place==='desert'){
    const ice=place==='glacier',hot=place==='volcano';
    for(let x=-6;x<124;x++){
      if(!ice&&!hot){
        const y=round(24+5*sin(x/18));
        p(x,y,1,43-y,'#ca874e');p(x,y+1,1,1,'#eab267');
        p(x,round(32+4*cos(x/16)),1,12,'#935046');
        p(x,round(37+3*sin(x/12)),1,9,'#5e3542');
      }else{
        const y=round(32-19*abs(sin(x*.072))+(x*13%3));
        p(x,y,1,43-y,ice?'#5081a7':'#5a2e3e');
        p(x,y,1,2+x%5,ice?'#c6effc':'#8e4240');
      }
    }
    if(!ice&&!hot){
      for(const [x,y,w] of [[22,7,29],[91,14,21],[42,21,14]]){
        for(let j=0;j<w;j++){
          p(x-j,y+j,j+1,1,'#aa6240');p(x,y+j,j+1,1,'#643643');
          p(x-j,y+j,2,1,'#ffc371');
        }
      }
      for(let i=0;i<28;i++){
        const x=(i*43+ms/35)%136-12;
        p(x,23+i%15,3+i%8,1,'#e9ad665e');
      }
      for(const x of [3,8,99,107]){
        const top=19+x%7;
        p(x,top,2,42-top,'#382134');
        for(let j=-1;j<=1;j++){
          line(x,top,x+7*j,top-4,'#382134');
          line(x+7*j,top-4,x+9*j,top-1,'#382134');
          line(x,top,x+6*j,top+2,'#382134');
        }
      }
    }else if(ice){
      for(const [x,h] of [[1,31],[6,17],[14,22],[38,14],[84,12],[95,19],[107,33]]){
        for(let j=0;j<h;j++){
          const u=round(j*.22);
          p(x-u,42-h+j,1+2*u,1,'#2e506f');p(x-u,42-h+j,1+u,1,'#386887');
          p(x-u,42-h+j,1,1,'#a8f9ff');
        }
        if(sin(x+ms/180)>.75)spark(x,42-h,'#e2ffff');
      }
    }else{
      for(let i=0;i<30;i++){
        p(29-i,10+i,16+2*i,1,'#321c30');
        p(29-i,10+i,1,1,'#c3442c');
        for(const x of [29,39])p(x+round(sin(i*.6)*2)+(x===29?-1:1)*round(i*.54),10+i,2,1,i%7===Math.floor(ms/85)%7?'#ffcf52':'#eb5527');
      }
      p(29,10,16,2,'#ffad36');
      for(let i=0;i<17;i++){
        const t=(ms/980+i*.31)%1;
        p(37+(i%2?-1:1)*t*(3+i%12),11-4*t*(1-t)*(4+i%9),1,1,'#ffb544');
      }
      p(-4,34,124,9,'#912938');ripple(33,'#ff642b');
    }
  }else if(place==='abyss'||place==='void'){
    const hell=place==='abyss';
    if(!hell){
      for(let j=-15;j<=15;j++){
        const y=round(j*.34);
        p(59+j,11+y,1,1,'#b58fed');
        p(59+j,10+y,1,1,'#8374f79b');
      }
      for(let i=0;i<90;i++)p((i*59+ms/340)%119,17+round(sin(i/8)*7)+i%4,1,1,'#ac8fea85');
      for(const [x,y,w] of [[3,16,12],[39,21,6],[83,13,9],[107,26,11]]){
        const top=y+round(sin(ms/410+x)*2);
        for(let i=0;i<w;i++)p(x-w+i,top+i,2*(w-i),1,i<2?'#b9a2fd':'#282450');
        p(x-2,top-6,4,6,'#221940');spark(x,top-6,'#80ffff');
        for(let j=0;j<w;j++)p(x+j-5,top+2+j%5,1,1,'#7356ba');
        for(let j=0;j<5;j++)p(x+j*3-4,top+w+((ms/200+3*j)%9),1,1,'#c6aaeea6');
      }
    }else{
      p(-5,21,126,23,'#661929');ripple(23,'#cc3830');
      for(let i=0;i<13;i++){
        const x=i*10,y=23-i*17%23;
        p(x-3,y,7,42-y,'#281222');p(x-2,y+1,2,40-y,'#42172a');
        p(x-4,y,9,2,'#150e1c');p(x+3,y+2,1,36-y,'#e14d2d');
        if(i%4===0)for(let j=0;j<12;j++)p(x-3+round(j*j*.04),y-j,7-round(j/2),1,'#170f1e');
      }
      for(let x=0;x<118;x++){
        const y=round(5+(x%30)*(30-x%30)*.052);
        p(x,y,1,1,'#110e1e');if(x%3===0)p(x,y+1,1,1,'#eb8754');
      }
      for(let i=0;i<30;i++)p(i*43%118,40-(ms/35+i*11)%34,1,1,'#ff8a3c');
    }
  }else if(place==='arena'){
    for(let x=-5;x<123;x++){
      const y=round(20-((x-56)/18)**2);
      p(x,y,1,42-y,'#8b4a37');p(x,y,1,1,'#f9c483');
      for(let i=0;i<5;i++)p(x,y+3+i*2,1,1,(x+i*7)%5?'#4f2431':'#bb8060');
      p(x,y+12,1,14,'#391f2a');
    }
    for(let x=0;x<120;x+=12){
      arch(x,31-round(((x-56)/18)**2),5,'#c78455');
      if(x%36===0)flag(x,9-round(((x-56)/18)**2),'#bc3236');
    }
  }else if(place==='city'){
    for(let i=0;i<11;i++){
      const x=i*13-6,y=16+(i*19)%12;
      p(x,y,13,29,stone);
      for(let j=0;j<9;j++){
        p(x+6-j,y-8+j,2*j+1,1,stone);
        p(x+6-j,y-8+j,2,1,snow?'#dfefff':haze);
      }
      p(x+2,y-6,2,6,stone);
      p(x,y,13,1,'#100e1b');p(x,y+5,13,1,'#100e1b');
      p(x,y,1,20,'#17111e');p(x+5,y,1,18,'#17111e');
      for(let j=0;j<4;j++)p(x+5-j,y-5+j,2,1,haze);
      for(let j=0;j<4;j++)p(x+2+j%2*6,y+4+Math.floor(j/2)*6,2,3,day?haze:'#f1a15a');
      if(i%3===0)for(let j=0;j<5;j++)p(x+2+j+sin(ms/330+j),y-7-j*2,2,2,'#eac7bc55');
    }
  }else{
    for(const [x,w,h] of [[0,12,27],[10,8,16],[35,9,19],[43,6,13],[66,5,15],[71,7,23],[93,12,11],[103,7,27]]){
      p(x,40-h,w,h,stone);
      for(let i=0;i<w;i+=3){
        p(x+i,38-h,2,3,stone);
        if(snow)p(x+i,38-h,2,1,'#cce0fb');
      }
      for(let j=0;j<h-6;j+=6)p(x+2,44-h+j,1,2,day?'#10192b':'#eda458');
    }
    flag(74,7,'#ab3e48');
  }
}

export function paintFooting(place:MapThemePreset,p:Paint,ms:number){
  if(place==='tavern'||place==='ocean'){
    p(-5,42,126,10,'#371f28');
    for(let j=0;j<3;j++){
      p(-5,42+j*3,126,1,j?'#784138':'#dd9461');
      for(let i=0;i<6;i++){
        const x=(i*23+j*13)%118;
        p(x,42+j*3,1,3,'#170f1d');p(x+2,43+j*3,1,1,'#bc714a');
      }
    }
  }else if(place==='void'||place==='abyss'||place==='volcano'){
    const fire=place!=='void';
    for(let i=0;i<12;i++){
      const x=i*11;
      p(x,42,10,1,fire?'#ff7636':'#a786ff');p(x,43,10,2,fire?'#552134':'#412c68');
      p(x+10,43,1,4+roundWave(ms,i),fire?'#ff5327':'#9874fc');
    }
  }else if(place==='forest'||place==='swamp'||place==='desert'||place==='arena'||place==='glacier'){
    const frost=place==='glacier',sand=place==='desert'||place==='arena';
    p(-5,42,126,3,frost?'#5984a8':sand?'#a75f42':'#25514a');
    p(-5,42,126,1,frost?'#deffff':sand?'#ffc578':'#8ba65c');
    for(let i=0;i<36;i++)p(i*17%119,44+i%3,1+i%4,1,frost?'#40547d':sand?'#7a3931':'#203441');
  }
}
function roundWave(ms:number,i:number){return Math.round(Math.sin(ms/230+i)*2);}
