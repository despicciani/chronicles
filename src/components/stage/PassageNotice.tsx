import {useState} from 'react';
import {Eye,Footprints,Users,X,ArrowRight} from 'lucide-react';
import {useCampaignFields} from '../../context/campaign/useCampaign';
import {nearPassage} from '../../shared/passage';
import type {SecretPassageAlert} from '../../shared/types';
import {prepareCrossing} from './PartyTravel';
import './passage.css';

function Threshold(){
  return <svg aria-hidden="true" className="vp-arch" viewBox="0 0 120 160">
    <defs>
      <radialGradient id="vp-sky" cy=".39" r=".58">
        <stop stopColor="#eefaf4"/><stop offset=".26" stopColor="#80c8c9"/>
        <stop offset=".65" stopColor="#355766"/><stop offset="1" stopColor="#121521"/>
      </radialGradient>
      <path id="vp-spire" d="M-1 0v-3l-7 1 5-7-3 1 4-8-2 1L0-27l4 12-2-1 4 8-3-1 5 7-7-1v3z"/>
    </defs>
    <path d="M5 142V68Q5 33 60 3Q115 33 115 68V142" fill="#161a20" stroke="#736144"/>
    <path d="M16 137V70Q16 39 60 15Q104 39 104 70V137Z" fill="url(#vp-sky)" stroke="#c49d65" strokeWidth="2"/>
    <circle cx="60" cy="60" r="13" fill="#fff8d4"/>
    <path d="M17 67L37 80 46 73 62 88 87 68 103 76V122H17Z" fill="#3f646c"/>
    <path d="M18 75L68 97 103 81V132H18Z" fill="#233c48"/>
    <g fill="#111c26">{[21,32,40,76,88,98].map((x,i)=><use key={x} href="#vp-spire" transform={'translate('+x+' '+(106+i%3*6)+') scale(.8 '+[1.8,1.1,1,.9,1.7,2][i]+')'}/>)}</g>
    <path d="M17 93L60 107 103 93V137H17Z" fill="#0a1119"/>
    <g fill="#202c36" stroke="#88a69f" strokeWidth=".8">{[0,1,2,3,4,5,6].map(i=><path key={i} transform={'translate(60 '+(104+i*4+i*i*.6)+')'} d={'M-'+(10+i*i)+' 0h'+(20+2*i*i)+'v'+(4+i)+'h-'+(20+2*i*i)+'z'}/>)}</g>
    <g className="vp-dust" fill="#fff3b9">{[26,64,93,42,81,55,71,35].map((x,i)=><circle key={i} cx={x} cy={114-i*5} r={i%2?.9:1.45} style={{animationDelay:-i*.51+'s'}}/>)}</g>
    <g stroke="#b39666" fill="none">{[1,-1].map(k=><path key={k} transform={'translate(60 0) scale('+k+' 1)'} d="M4 7Q50 33 50 69V130M44 87H55M44 92H55M44 119H55M44 123H55M43 62L54 59M37 43L46 38M22 28L28 21"/>)}</g>
    <path d="M60 1L67 10 60 25 53 10Z" fill="#382c24" stroke="#ebc686"/>
    <path d="M60 5L63 10 60 19 57 10Z" fill="#bcf6ea"/>
  </svg>;
}

export function PassageNotice({notice:n,close}:{notice:SecretPassageAlert;close:()=>void}){
  const {campaign:c,role,myCharacter,updateCampaign,crossSecretPassage}=useCampaignFields('campaign','role','myCharacter','updateCampaign','crossSecretPassage');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const gm=role==='gm';
  const source=c.maps.find(m=>m.id===n.sourceMapId);
  const gate=source?.gmMarkers?.find(p=>p.id===n.markerId&&p.kind==='secret');
  if(!source||!gate||(!gm&&(!myCharacter||!(gate.revealed||gate.visibleToCharacterIds?.includes(myCharacter.id)))))return null;
  const token=source.tokens.find(t=>gm?t.id===n.tokenId:t.type==='character'&&t.referenceId===myCharacter?.id);
  if(n.tokenId&&!token)return null;
  const dest=c.maps.find(m=>m.id===gate.targetMapId);
  const exit=gm&&dest?.gmMarkers?.find(p=>p.id===gate.targetMarkerId);
  const nearby=token&&nearPassage(token,gate);
  async function cross(){
    if(!token||!dest||busy)return;
    setBusy(true);
    const reason=await crossSecretPassage({sourceMapId:n.sourceMapId,markerId:n.markerId,targetMapId:dest.id,tokenId:token.id});
    if(reason){setBusy(false);setError(reason);}else close();
  }
  return <section className="vp-notice" aria-label="Passagem secreta">
    <Threshold/>
    <button aria-label="Fechar passagem" disabled={busy} onClick={close}><X size={16}/></button>
    <div>
      <small>{gate.revealed?'Passagem revelada':gm?'Passagem oculta':'Descoberta secreta'}</small>
      <h3>{gate.title||'Passagem secreta'}</h3>
      {gate.description&&<p>{gate.description}</p>}
      {gm&&n.tokenName&&<p>{n.tokenName} encontrou a passagem.</p>}
      {dest&&<strong><ArrowRight size={15}/>{dest.name}{exit&&' · '+exit.title}</strong>}
      {!gm&&dest&&!nearby&&<p>{token?'Aproxime-se da entrada no chão para atravessar.':'Seu herói está em outro mapa.'}</p>}
      {error&&<p role="alert">{error}</p>}
      <footer>
        {gm&&!gate.revealed&&<button disabled={busy} onClick={()=>updateCampaign(prev=>({...prev,maps:prev.maps.map(m=>m.id!==source.id?m:{...m,gmMarkers:m.gmMarkers?.map(p=>p.id===gate.id?{...p,revealed:true}:p)})}))}><Eye size={14}/>Revelar</button>}
        {token&&dest&&<button className="vp-cross" disabled={busy||(!gm&&!nearby)} onClick={cross}><Footprints size={15}/>{busy?'Atravessando…':gm?'Mover '+token.name:'Atravessar'}</button>}
        {gm&&dest&&<button className="vp-party" disabled={busy} onClick={()=>{prepareCrossing(source.id,gate.id,dest.id);close()}}><Users size={15}/>Preparar grupo</button>}
      </footer>
    </div>
  </section>;
}
