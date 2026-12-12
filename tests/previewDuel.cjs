// Standalone preview of the exact React renderer, with example rolls.
const fs=require('node:fs');
const {buildSync}=require('esbuild');
const output='release/previews';
fs.mkdirSync(output,{recursive:true});
const bundle=buildSync({
  stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import {PixelStrike} from './src/components/PixelStrike';
    import {completedStrike} from './src/shared/weaponRules';
    const root=createRoot(document.querySelector('main'));
    let id=0;
    function play(type,damageTotal){
      const duel={phase:'damage-result',hitSuccess:true,damageFormula:'2d4',damageType:type,damageTotal};
      const cue=completedStrike({...duel,id:String(++id),damageApplied:true,rangedStrike:type!=='Corte',actionTitle:type});
      root.render(cue?<PixelStrike key={id} cue={cue}/>:null);
      document.querySelector('p').textContent='2d4 · '+type+' · '+damageTotal+' de 8'+(damageTotal===4?' · Sem animação':'');
    }
    for(const b of document.querySelectorAll('button')){
      b.onclick=()=>play(b.dataset.type,Number(b.value));
    }
    play('Fogo',6);
  `,loader:'jsx',resolveDir:process.cwd()},
  platform:'browser',bundle:true,minify:true,write:false,jsx:'automatic',loader:{'.css':'empty'}
}).outputFiles[0].text;
const css=fs.readFileSync('src/components/duel-motion.css','utf8');
const font=fs.readdirSync('dist/assets').find(name=>/^cinzel-latin-600.*woff2$/.test(name));
const uri=fs.readFileSync('dist/assets/'+font).toString('base64');
const page=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vigília · Bom golpe</title><style>
@font-face{font-family:Cinzel;src:url(data:font/woff2;base64,${uri});font-weight:600}
body{background:radial-gradient(ellipse,#25202a,#0a090c);color:#eac997;margin:0;min-height:100vh;display:grid;place-items:center;font:600 16px Cinzel,serif;text-align:center}
main{position:relative;min-height:146px;display:grid;place-items:center}
main::before{content:'✧';color:#a69475;font-size:34px}
button{font:600 14px Cinzel;color:#edcc9c;background:#100e0d;border:1px solid #ceac76;padding:9px 16px;cursor:pointer;margin:3px}
button:hover{background:#3b2f24}p{font:16px Georgia;color:#efe1ce}
${css}</style><body><section><h1>Bom golpe</h1><main></main><p></p><button data-type="Corte" value="5">Corte</button><button data-type="Disparo" value="6">À distância</button><button data-type="Fogo" value="6">Fogo</button><button data-type="Gelo" value="7">Gelo</button><button data-type="Raio" value="8">Raio</button><button data-type="Corte" value="4">Testar 4 de 8</button></section><script>${bundle.replaceAll('</script','<\\/script')}</script></body></html>`;
for(const file of ['critico','bom-golpe'])fs.writeFileSync(output+'/'+file+'.html',page);

const theatre=buildSync({
  stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import {StrikeGallery} from './src/components/StrikeGallery';
    const root=createRoot(document.querySelector('dialog'));
    const recent=['arrow','slash','frost'].map((kind,i)=>({
      id:'preview-'+i,kind,shot:i===0?'bow':undefined,ranged:kind!=='slash',damage:6+i,max:8,
      weather:['embers','rain','snow'][i],timeOfDay:['bloodmoon','night','dawn'][i]
    }));
    root.render(<StrikeGallery recent={recent} close={()=>document.querySelector('dialog').close()}/>);
    const open=()=>document.querySelector('dialog').showModal();
    document.querySelector('#show').onclick=open;
    open();
  `,loader:'jsx',resolveDir:process.cwd()},
  platform:'browser',bundle:true,minify:true,write:false,jsx:'automatic',loader:{'.css':'empty'}
}).outputFiles[0].text;
const layout=fs.readFileSync('src/components/vigilia.css','utf8').replaceAll('/table-art/','../../../public/table-art/');
fs.writeFileSync(output+'/teatro.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vigília · Teatro de golpes</title><style>
@font-face{font-family:Cinzel;src:url(data:font/woff2;base64,${uri});font-weight:600}
:root{--font-ui:Georgia,serif}*{box-sizing:border-box}body{background:#101017;color:#f6d594;text-align:center;font:600 18px Cinzel}
dialog{text-align:left}button{cursor:pointer;color:inherit;background:#1c1714;border:1px solid #ca9977;padding:10px 15px}header button{display:flex}
${layout}</style><body><h1>Cenas de exemplo</h1><button id="show">Abrir teatro</button><dialog class="v-dialog" aria-label="Teatro de golpes"></dialog><script>${theatre.replaceAll('</script','<\\/script')}</script></body></html>`);
