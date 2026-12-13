import { PolyhedralDiceOverlay } from '../src/components/PolyhedralDiceOverlay';
import { CampaignBindingsProvider } from '../src/context/campaign/useCampaign';
import type { CampaignContextValue } from '../src/context/campaign/types';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SpellAim } from '../src/components/stage/SpellAim';
import { ClueArtifact } from '../src/components/ClueArtifact';
import { getSpellAreaCells, getTokensInsideTemplate } from '../src/shared/rulesEngine';
import { campaignFixture, tokenFixture } from './fixtures';

export async function checkTablePresentation(check: (value: boolean, label: string) => void) {
  const host = document.createElement('div');
  const root = createRoot(host);
  const map = campaignFixture().maps[0];
  const terrain = {'2,1':'wall'} as const;
  try {
    for (const kind of ['fireball','frost','heal','lightning'] as const) {
      await act(async () => root.render(<SpellAim shape="line"
        x={1.5} y={1.5} radius={4} angle={0} cellPx={40} kind={kind} color="#deb"/>));
      check(!!host.querySelector('path.aim-mark-'+kind), kind+' has a distinct aiming mark');
    }
    await act(async () => root.render(<SpellAim shape="sphere" x={2} y={3} radius={2} angle={0} cellPx={40} kind="fireball" color="#fa8"/>));
    check(host.querySelector('defs circle')?.getAttribute('r') === '80', 'fireball preview is a continuous circle at its actual radius');
    for (const shape of ['sphere','cube','cone','line'] as const) {
      let grabbed = false;
      await act(async () => root.render(<SpellAim placed shape={shape} x={3} y={3} radius={3} angle={45}
        cellPx={40} color="#bc9" onMouseDown={()=>{grabbed=true;}}/>));
      const contour = host.querySelector('use')!;
      contour.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
      check(grabbed && contour.parentElement?.getAttribute('transform') ===
        (shape==='cone' || shape==='line' ? 'rotate(45)' : 'rotate(0)'), shape+' template retains its orientation and grab control');
    }
    const line = {id:'line',label:'Linha',color:'#bc9',shape:'line' as const,x:0,y:0,radiusSquares:2,angleDeg:90};
    const field = {tokens:[tokenFixture('axis',{x:0,y:3}),tokenFixture('flank',{x:2,y:3}),tokenFixture('beyond',{x:0,y:5})]};
    check(getTokensInsideTemplate(field,line).map(t=>t.id).join() === 'axis', 'legacy line templates preserve their original width');
    check(getTokensInsideTemplate(field,{...line,widthSquares:4}).map(t=>t.id).join() === 'axis,flank', 'widening a rotated line adds lateral targets without extending its reach');
    await act(async()=>root.render(<SpellAim placed shape="line" x={0} y={0} radius={4} widthSquares={4} angle={90} cellPx={40} color="#bc9"/>));
    check(host.querySelector('defs path')?.getAttribute('d')==='M0 -80H160V80H0Z','rendered line shows the chosen width and length');
    const cells = getSpellAreaCells(map,'line',1.5,1.5,4,0,terrain,{});
    check(cells.length === 1 && cells[0].x === 1 && cells[0].y === 1,
      'area resolution excludes the solid wall and the squares behind it');
    const campaign = campaignFixture();
    const overlay = { campaign, role:'gm', latestRollForOverlay:{id:'fire', title:'Bola de Fogo (Área 6m • 0 alvo(s))',
      rollerName:'Cezar', diceSkin:'fire', formula:'8d6', total:28, rolledDice:Array.from({length:8},()=>({sides:6,value:3}))} } as unknown as CampaignContextValue;
    await act(async()=>root.render(<CampaignBindingsProvider value={overlay}><PolyhedralDiceOverlay/></CampaignBindingsProvider>));
    const tray = host.querySelector<HTMLElement>('.roll-felt');
    check(tray?.style.getPropertyValue('--pool-columns')==='4' && tray.querySelectorAll('.die-face-value').length===8,
      'the fireball tray lays out all eight dice in two rows of four');
    check(host.querySelector('h2')?.textContent==='Bola de Fogo' && host.querySelector('.roll-area-caption')?.textContent==='Área de 6 m · 0 alvos',
      'the fireball heading keeps the area and target count separate from the spell name');
    for (const presentation of ['letter','engraving'] as const) {
      await act(async () => root.render(<ClueArtifact title="Capela" text="Ao anoitecer" imageUrl="test.png" presentation={presentation}/>));
      const artifact = host.querySelector('article')!;
      check(artifact.dataset.style === presentation && artifact.textContent?.includes('Ao anoitecer') === true,
        presentation+' shows the clue in its chosen format');
      const zoom = artifact.querySelector('button')!;
      await act(async () => zoom.click());
      check(zoom.getAttribute('aria-pressed') === 'true', presentation+' image expands');
      check(!!document.querySelector('.clue-lens[open]')&&!document.querySelector('.clue-lens [aria-pressed]'),
        presentation+' shared lens does not offer private pin controls');
      await act(async () => zoom.click());
    }
  } finally {
    await act(async () => root.unmount());
  }
}
