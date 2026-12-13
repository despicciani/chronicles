import { ShieldAlert, Ban, Footprints, Sparkles } from 'lucide-react';
import { checkJump } from '../../shared/combatManeuvers';
import { teleportRange, validateTeleportDestination } from '../../shared/rulesEngine';
import type { CampaignState, PendingAttackChoice, TacticalMap, MapToken } from '../../shared/types';
import { TokenPortrait } from '../TokenPortrait';

type Point = {x:number; y:number};

export function previewLanding(campaign:CampaignState, map:TacticalMap, choice:PendingAttackChoice,
  token:MapToken, point:Point, isGm:boolean) {
  const hero = token.type === 'character' ? campaign.characters.find(h => h.id === token.referenceId) : undefined;
  const unit = campaign.settings.gridSquareMeters || 1.5;
  const jumping = !!choice.jumpMapId;
  const jump = choice.jumpMapId && choice.jumpMapId === map.id
    ? checkJump(campaign, map.id, token.id, point.x, point.y, isGm) : undefined;
  const result = jumping ? jump?.landing : validateTeleportDestination({
    map, casterToken:token, casterChar:hero, targetX:point.x, targetY:point.y,
    maxRangeMeters:teleportRange(choice, unit), sqMeters:unit,
    requiresSight:choice.teleportRequiresSight !== false, isGm,
    compendiumConditions:campaign.compendium.conditions,
  });
  const size = Math.max(1, Math.round(token.size || 1));
  const from = {x:token.x + size/2, y:token.y + size/2};
  const to = {x:point.x + size/2, y:point.y + size/2};
  return {
    token, hero, from, to, size, point, jumping,
    valid:!!result?.valid, distance:result?.distanceMeters,
    reason: result?.valid ? undefined : jump?.error || result?.reason || 'Destino indisponível',
    origin: choice.teleportAoeOrigin === 'arrival' ? to : from,
  };
}

export type Landing = ReturnType<typeof previewLanding>;

export function LandingAim({landing, cellPx, danger}:{landing:Landing; cellPx:number; danger:boolean}) {
  const {token, hero, size, from, to, jumping, valid} = landing;
  const x = from.x*cellPx, y = from.y*cellPx;
  const dx = to.x*cellPx, dy = to.y*cellPx;
  const diameter = size*cellPx;
  const radius = diameter/2;
  const accent = valid ? jumping ? '#f2cb84' : '#9cdeea' : '#ff9c85';
  const path = jumping
    ? 'M'+x+' '+y+' Q'+(x+dx)/2+' '+(Math.min(y,dy)-cellPx*.94)+' '+dx+' '+dy
    : 'M'+x+' '+y+' L'+dx+' '+dy;
  const Icon = valid ? jumping ? Footprints : Sparkles : Ban;
  const badge = Math.max(15, Math.min(23, diameter*.42));
  return <div className="absolute inset-0 pointer-events-none z-35" data-landing={valid?'valid':'invalid'}>
    <svg width="100%" height="100%" className="absolute overflow-visible" fill="none" aria-hidden="true">
      <path d={path} stroke="#140f10" strokeWidth={4} opacity=".65"/>
      <path d={path} stroke={accent} strokeWidth={2} strokeDasharray={jumping?'7 5':'2 5'} strokeLinecap="round"/>
      <g transform={`translate(${dx} ${dy})`} stroke={accent}>
        <circle r={radius} fill={valid?'#10171ecc':'#541c1944'} strokeWidth={1.5}/>
        {[0,90,180,270].map(a=><path key={a} transform={`rotate(${a}) translate(0 ${-radius})`}
          d="M-6 -2 L0 -6 6 -2 M0 -3 V1" strokeWidth={1.5}/>)}
      </g>
    </svg>
    <div data-landing-point className="absolute" style={{left:dx-radius,top:dy-radius,width:diameter,height:diameter}}>
      {danger && <span className="area-danger" aria-label="Risco de fogo amigo"><ShieldAlert size={16}/></span>}
    </div>
    {valid && diameter>=22 && <div className="absolute opacity-65" style={{left:dx-radius+4,top:dy-radius+4}}>
      <TokenPortrait name={token.name} imageUrl={hero?.portraitUrl || token.imageUrl}
        playerColor={hero?.playerColor || token.color} frameStyle={hero?.tokenFrameStyle || token.frameStyle || 'gold'}
        sizePx={diameter-8}/>
    </div>}
    <Icon className="absolute rounded-full" size={badge} aria-hidden="true"
      style={{left:dx-badge/2,top:dy+radius-badge*.7,background:'#151115',color:accent,border:'1px solid',padding:3}}/>
  </div>;
}
