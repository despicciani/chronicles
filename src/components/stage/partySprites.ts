import type {PartyLook} from '../../shared/strikeHero';

// Half-cell pixels. Heads and jackets have independent motion, bound to the same grip.
type Model={colors:Record<string,string>;head:string;coat:string;arm:string};
export const partySprites:Record<PartyLook,Model>={
  azar:{
    colors:{A:'#fff9ef',B:'#cec7d7',C:'#837e9e',D:'#3c314e',E:'#21182c',F:'#745572',G:'#ff936d',I:'#9ae8ff',J:'#fff8d9'},
    arm:'#655477',
    head:`
..........CCB
......B..CA.....E
..B..BAABAAEEEDD....#
...BBAAAAAAAEEEEEED#
..CBAAAABAAADDEEED##
.CBAAAABAAAADDEEEEEE
..BAABAAAAABEEEDEEE##
.BAABAAAABADEEDDEEE#
CABBAAABABDE#EDDEEEE#
..BBABBABpDE#Ef#D##E##
.BBBBCB##fDE#f#####D
..CBCfJIIpfE#pJG#DE#
.CBBCfJI#ppp#pJG#D##
..CCfsspppppppffEC
...C#fspppppppfE#
.....#fssppspfE#
......##fsff#E#
........#f#E#
`,
    coat:`
.......#fss#E#......
.....#ABAf#DEEF#....
...#AAABA#DEEDEEF#..
..#BAAAA##DEFGJGE#..
..#BAAB#E#EEJJJED#..
..#BAB##EDEEGFFF#...
..#BA##A#EEFEDDE#...
..#B##AA#EEDGED#....
..###BAA#E#EJEDE#...
..#f#BAA#EEDGEF#....
..#s#CBA#DEEEE#.....
..##EEEEETTDEE#.....
....#DDD#E#DDD#.....
....#EDD#E#DDD#.....
....#EDD###EDD#.....
....#DD#...#DD#.....
...#EDD#...#EDD#....
...#EDD#...#EDD#....
...#CD#.....#ED#....
...#ED#.....#ED#....
..#EE#......#EE#....
..#DE#......#EDD#...
.#EEE#......#EEEED#.
.#####......#######.`
  },
  aurora:{
    colors:{A:'#fff1b6',B:'#eebd6d',C:'#b37745',D:'#744133',E:'#fffdf2',F:'#ceafaf',I:'#54bbe4',J:'#fffbe4',G:'#ffd266'},
    arm:'#ffdb98',
    head:`
.......DCCCCC
.....DCBAAAABBCC
....DCBAAABBAAAAC
...DCBAABBBBAAAABC
..DCBABBAAABsBAAABC
..CBAABAAABpppBAABC
.DCAABAAABsppppBAAB
.DBAAAABCsppppppsAB
.DBAABCsDDffpppffCB
.CBABsfspfffsppffCB
.CABssf####fspp##CB
.CBApffEII#ppppEI#B
.CBBGsfEI#pppppI#CB
.BABJsffppppppppfCB
.BACBsffppppprpfCBA
.BBCABCCsfppppfDCAB
CBCDCBADCffsffD.CBB
BA.DCBACD...D...CBA`,
    coat:`
..CBACDsfpppsDCBBA.
.BBADCsspppppsCABA.
.CBADGsspppppsGABA.
.CBABGEsppppsEEABC.
.BCABFEEEsEEEEEBC..
.ABCBFEFFFFGFEEB...
.BCCGFEGGGGGGFF#...
.CDfspEGCGGCGEE#...
.BDfspFGGCGGGFE#...
.CDfsfFGCTGCGFE#...
.BDff#EGGGGGGEE#...
.CD##FEEEEFEEEE#...
.BC#FEEEEFEEEFEE#..
.C#FEEFEEGEEEGFE#..
.DFEEGEEGEEEFEGEE#.
.#EEGFEGEEEGFEGFE#.
.#EGFEGEEEGFEEFGEE#
#EGEEGEEEGFEEEFGEE#
#EEEGEEEGFEEEFFEGEE
GGGGGGGGGGGGGGGGGGG
..#DCB#.....#CB#...
..#DG#......#CG#...
.#CGG#......#CGGG#.
.#####......######.`
  },
  cezar:{
    colors:{A:'#fff4df',B:'#d7cede',C:'#9086ae',D:'#44354c',E:'#96513e',F:'#ce865b',G:'#a91835',I:'#51de98',J:'#faffd4'},
    arm:'#c47c53',
    head:`
........C..BB...A
...AB..CBAAAAABAA..B
....BABBAABAAAAAABB
..BBBAAABBAABBAAAAB
.BBAABAAABABBBBAABBC
..BBBAABBABBCffCCBCB
.BABBBBCsBCfppppsCBC
CBABCCfspppppppppsCB
.BCBfsfsspppppppssC
CCBBssfCCCsspppCCCs
.CBsf######fff#####
..Cfs#AAJI####AJI##
...sf#sJI#s#p#JIs#f
...Csf####sppf###sf
....Dsfpppppsppppf
.....Dfsppprrrppf
......Dffppppspf
........DffffD`,
    coat:`
.....EFAAffsAAEF....
...EFFEGGAAGGGEFF...
..EFFFEGGGGGGGEFF#..
..FEFEDAGGGAGADEF#..
..FEFDAAAAGAAADFE#..
..EFFEDBAAAAADFFE#..
..EFFDDDBGAADDDFE#..
..DEFFDDDAADDDEFE#..
..DEFFEDDDDDDEFFE#..
..DEFFEDDTDDDEFFE#..
..DEFBEDDDDDEEFFE#..
..DEAAEDDTDDDEEFE#..
..EsffEDDDDDDEEFE#..
..DffDEDDD#DDEEFE#..
..EFFEDD##.#DDEFE#..
.EFFEEDD#..#DDEFE#..
.EFFEED#....#DDEE#..
.EFEDD#.....#DDDE#..
.EDDCD#.....#DD#....
..#DD#......#DD#....
..#DD#......#DD#....
..#DE#......#DE#....
.#EEE#......#EEEE#..
.#####......######..`
  },
  prowler:{
    colors:{A:'#eff6ee',B:'#9fb8c9',C:'#5a718d',D:'#27374d',E:'#101725',F:'#3b4965',G:'#647f90',I:'#76ebff',J:'#ecffff'},
    arm:'#627995',
    head:`
.......GGGGG
.....GGBCCGGGG
....GCCCDDDCCGG
...CFDCDDFDCDDCB
..CFDDDFDDDDDFDCB
.CDDDDFDDFCCCCCGGB
.CDDFDDCCGGBBBAAAB
CDDDDFCCBABAAABBCB
FDCCCFDEBBCBBCCBBA
FDCCDEE#Csspsppppf
FDDDEEEsfDDfffssff
DDDEE#Es###########
DDEEE#DE#DFDD#DDD#
DEEEEDDE#EEEE#EEE#
EEEEFFDDE#DCGGGC#
EEEFFCDDEEDFFFD#
EEFFDDDDDEEEEDC#
EFDDDDDEEE#####
`,
    coat:`
...CCDDFDDDEEFFDDC..
..CDDGCDDDEEDFFCDD#.
.CDFDCGCDDDDDDDCFD#.
.FDDEFFGGCDEEDCCFD#.
.CFDDFDDDGGCDEEFFD#.
.CDCDDDEEEDDGGCDED#.
.FDDDFGCCGDGCCGCDD#.
.DEEDECDDCEDDDCDGD#.
.EDEDECDDCEDDDCDDF#.
.EEDDEDDDDDDDDDDED#.
.ECDCETTGEEDDGCCFD#.
.FDDEEDEEEEEDDEEDD#.
.DFDEDDDDDDEDDDDD#..
.EDEECDEDD##DFDDD#..
.EEEDCDDDE..#DDDD#..
.DEEDDDD#....#DCD#..
.EEEDCD#.....#DCDE#.
.FEEDDD#.....#DDD#..
.EEEFG#......#FGD#..
.EEEDD#......#DDD#..
.EEED#.......#EED#..
.EEED#.......#EED#..
.EDDD#.......#DDFDD#
.#####.......#######`
  },
  nikita:{
    colors:{A:'#ff5151',B:'#c81e30',C:'#741429',D:'#22243b',E:'#31191e',F:'#5a322c',G:'#945538',I:'#bd7151',J:'#fff8ec',p:'#b86c4b',s:'#8e4836',f:'#5e302b'},
    arm:'#ee3040',
    head:`
......FF.EFF.EF
....EFFFEFEFEFFF
..EFFEEFFEEEFEFFF
.EFEEFEEEEEFEFEEFF
.EEEFEEEFEEEEEEFEFE
EFFEEEFEFEEEFEEEEEFF
EEEFEEEEEEEEEFEEEEE
.EEEEEEFFEssssGEFEE
.EEEEFssppppppppsE
..EEEsfFFsppppsFFs
..EEfsEEE#ssps#EEE
..Esfsfpffssppfffs
..EffsfJI#spppJ#sf
...Efssppsspppsssf
....Efspppfssfpps
.....Efssppffpps
......Efffssssf
........EEffEE`,
    coat:`
..CAAAABBDEfsffDBBA.
.AABBBBDDDfsfsDDABA
.ABCDDDDDDfffsDDBBB
.BCFFCBCDJJsJJDCBBB
.BCFGACBDJJJJJDCBAB
.CBFGABCJDTDJCBCBAB
.BAFGABCJJTJJCBCBAB
.BAFGABCJJJJJCBCBAB
.BAFFBBCJJJJJCBCBBB
.BCFFBBCJJJJJCBCABB
.BC##BBCJJJJJCBCBBB
.BCFFBBCJJJJJCBCBBC
.CBBBABCJJJJJCBCBBC
.CCBBAACDDDDDCBBBCC
..#CCCBDDD#DDDBCC#.
...#DDDD#..#DDDD#..
...#DDDD#..#DDDD#..
...#DDD#....#DDD#..
...#DDD#....#DDD#..
...#DDD#....#DDD#..
...#DDD#....#DDD#..
...#BBC#....#BBC#..
..#JJJJ#....#JBJJJ#
..######....#######`
  }
};

type Pixel=(x:number,y:number,w:number,h:number,color:string)=>void;
const split=(s:string)=>s.trim().split('\n').map(row=>[...row]);
const frames=new Map<PartyLook,{head:string[][];coat:string[][]}>();
export function drawPartyHero(id:PartyLook,p:Pixel,x:number,y:number,ms:number,lean:number,run:number,squat:number,trim:string){
  const model=partySprites[id];
  const colors:Record<string,string>={'#':'#100e1c',s:'#dc916e',p:'#ffcf99',f:'#a55a50',r:'#9f433e',T:trim,...model.colors};
  let sprite=frames.get(id);
  if(!sprite){
    sprite={head:split(model.head),coat:split(model.coat)};
    frames.set(id,sprite);
  }
  const wx=x+1.5,top=y+6;
  const hx=wx+lean,hy=y-2+squat;
  const wave=Math.sin(ms/112),flare=Math.sin(ms/184);
  if(id==='azar'){
    // Fold, stretch, then dissolve the torn wing back into the shoulder.
    for(let j=0;j<25;j++){
      const u=j/24,dx=wx+3-j*.5;
      const ridge=top+3-(9+3*flare+run*4)*u+2*Math.sin(u*Math.PI);
      const fringe=(1-u)*(8+Math.sin(17*u+wave)*3);
      p(dx,ridge,.5,.5+fringe,'#130e20');
      p(dx,ridge+.5,.5,.5+fringe*.62,'#38203a');
      if(j%8<6)p(dx,ridge,.5,.5,'#995373');
      if(j%8===0)for(let k=0;k<5;k++)p(dx-k*.5,ridge-k*.5,.5,1,'#1e1426');
    }
    for(let i=0;i<7;i++){
      const u=(i*.32+ms/780)%1;
      p(wx-u*9+Math.sin(i*5+u*3),top+6-u*12,.5,1,i%2?'#eb5d55':'#210f2d');
    }
  }
  if(id==='aurora'){
    for(let k=0;k<4;k++)for(let j=0;j<22;j++){
      const u=j/22,xx=hx+k*.68-u*(4+4*run)+Math.sin(8*u+wave+k)*1.2;
      p(xx,hy+4+j*.5,1.5,.5,'#8c4d23');p(xx+.5,hy+4+j*.5,1,.5,k%2?'#e7a950':'#ffdc87');
    }
    for(let i=0;i<26;i++){
      const a=i*Math.PI/13;
      p(hx+5+4.6*Math.cos(a),hy-1+.8*Math.sin(a)+wave*.5,1,.5,i%3?'#f9bb55':'#fff9d1');
    }
    for(let i=0;i<8;i++){
      const u=(i*.37+ms/1050)%1,xx=wx+Math.sin(4*i)*7,yy=y+12-17*u;
      p(xx,yy,.5,1.5,'#fff0a8');p(xx-.5,yy+.5,1.5,.5,'#fff0a8');
    }
  }
  if(id==='cezar'){
    for(let i=0;i<17;i++){
      const u=(i*.41+ms/1300)%1,xx=wx+2-u*10+2*Math.cos(u*11+i),yy=top+9-u*13+Math.sin(i)*3;
      p(xx,yy,3,1,i%2?'#58d99f77':'#97ff9d99');p(xx+1,yy-1,1.5,2.5,'#70eda77c');
      p(xx+2,yy-.5,.5,.5,'#c7ffce');
    }
  }
  sprite.coat.forEach((row,j)=>{
    const u=j/23;
    row.forEach((key,i)=>{
      if(key==='.')return;
      const leg=j>=14&&(id!=='aurora'||j>=20);
      const stride=leg?run*(i<10?-1:1)*Math.max(0,u-.6)*7:0;
      const hem=id==='aurora'&&j>10?Math.sin(ms/96+j*.32)*(u-.4)-run*3*u:0;
      p(wx+i*.5+lean*(1-u)*.68+stride+hem,top+j*.5+squat*Math.min(1,(1-u)*2)-(stride<0?run*1.5:0),.5,.5,colors[key]);
    });
  });
  sprite.head.forEach((row,j)=>row.forEach((key,i)=>{
    if(key==='.')return;
    const tip=j<5&&i<6&&id!=='prowler'&&id!=='nikita'?wave*.45:0;
    p(hx+i*.5+tip,hy+j*.5,.5,.5,colors[key]);
  }));
  if(id==='prowler'||id==='cezar'){
    const glint=(ms%1700)/95;
    if(glint<4)p(hx+5+glint,hy+5.5,.5,1,id==='prowler'?'#a3e7ff':'#ddfff1');
  }
  if(id==='nikita'){
    const hood=wx+lean*.68;
    p(hood-.5,top+squat,3,.5,'#ff7361');p(hood-1,top+squat+.5,2,.5,'#eb3342');
    p(hood-1.5,top+squat+1,2,3,'#7f1327');
  }
}
