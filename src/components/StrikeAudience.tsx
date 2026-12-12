import {createPortal} from 'react-dom';
import {useCampaignFields} from '../context/campaign/useCampaign';
import {PixelStrike} from './PixelStrike';

export function StrikeAudience(){
  const {pixelStrike}=useCampaignFields('pixelStrike');
  if(!pixelStrike)return null;
  return createPortal(<div className="v-strike-stage">
    <PixelStrike key={pixelStrike.id} cue={pixelStrike}/>
  </div>,document.body);
}
