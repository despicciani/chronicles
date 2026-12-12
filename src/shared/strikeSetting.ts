import type {MapThemePreset,TacticalMap} from './types';

export const strikePlaces:Record<MapThemePreset,string>={
  castle:'Muralhas do castelo',crypt:'Cripta das velas',tavern:'Taverna do cervo',
  forest:'Bosque de pinheiros',swamp:'Brejo dos fogos-fátuos',ocean:'Convés em alto-mar',
  desert:'Dunas antigas',arena:'Anfiteatro',city:'Telhados da cidade',
  sanctuary:'Santuário de vitrais',glacier:'Picos de gelo',volcano:'Caldeira de lava',
  abyss:'Portões do abismo',void:'Ilhas astrais'
};

// Copy only public, bounded scenery metadata into the cue, never a map or asset URL.
export function strikeSetting(map?:TacticalMap){
  const place=map?.strikeBackdrop||map?.themePreset;
  return {
    place:place&&Object.hasOwn(strikePlaces,place)?place:'castle' as const,
    timeOfDay:map?.timeOfDay||'none' as const,
    weather:map?.weather||'none' as const
  };
}
