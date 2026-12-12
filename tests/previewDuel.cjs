// Standalone preview of the exact React renderer, with example rolls.
const fs=require('node:fs');
const {buildSync}=require('esbuild');
const output='release/previews';
fs.mkdirSync(output,{recursive:true});
const bundle=buildSync({
  stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import {PixelStrike} from './src/components/PixelStrike';
    const root=createRoot(document.querySelector('main'));
    let id=0;
    function play(type,damageTotal){
      const duel={phase:'damage-result',hitSuccess:true,damageFormula:'2d4',damageType:type,damageTotal};
      root.render(<PixelStrike key={++id} duel={duel}/>);
      document.querySelector('p').textContent='2d4 · '+type+' · '+damageTotal+' de 8'+(damageTotal===4?' · Sem animação':'');
    }
    for(const b of document.querySelectorAll('button')){
      b.onclick=()=>play(b.dataset.type,Number(b.value));
    }
    play('Corte',6);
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
main::before{content:"CA 15";display:grid;place-items:center;background:linear-gradient(#435367,#161f33);clip-path:polygon(50% 0,94% 15%,90% 70%,50% 100%,10% 70%,6% 15%);width:80px;height:96px;color:#f4e8d2}
button{font:600 14px Cinzel;color:#edcc9c;background:#100e0d;border:1px solid #ceac76;padding:9px 16px;cursor:pointer;margin:3px}
button:hover{background:#3b2f24}p{font:16px Georgia;color:#efe1ce}
${css}</style><body><section><h1>Bom golpe</h1><main></main><p></p><button data-type="Corte" value="5">Corte</button><button data-type="Fogo" value="6">Fogo</button><button data-type="Gelo" value="7">Gelo</button><button data-type="Raio" value="8">Raio</button><button data-type="Corte" value="4">Testar 4 de 8</button></section><script>${bundle.replaceAll('</script','<\\/script')}</script></body></html>`;
for(const file of ['critico','bom-golpe'])fs.writeFileSync(output+'/'+file+'.html',page);
