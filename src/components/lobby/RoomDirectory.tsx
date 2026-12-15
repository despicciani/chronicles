import { ArrowRight, Castle, Check, CircleHelp, KeyRound, Monitor, RadioTower, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import { TABLE_VERSION, compatibleVersion } from '../../shared/version';

export interface DiscoveredRoom {
  version?: string;
  session?: string;
  online?: boolean;
  url: string;
  roomCode: string;
  campaignName: string;
  gmName: string;
  coverUrl: string;
  characterCount: number;
  isLocal: boolean;
}

interface Props {
  rooms: DiscoveredRoom[];
  scanning: boolean;
  failed: boolean;
  refresh: () => void;
  join: (url: string, session?: string) => void;
}

export function RoomDirectory({ rooms, scanning, failed, refresh, join }: Props) {
  return <section className="room-directory" aria-label="Mesas disponíveis">
    <header>
      <h3><RadioTower size={18}/>Mesas disponíveis</h3>
      <button type="button" onClick={refresh} disabled={scanning}>
        <RefreshCw size={14} className={scanning ? 'room-scanning' : ''}/>{scanning ? 'Procurando…' : 'Atualizar'}
      </button>
    </header>
    {failed && <p role="status">Falha ao procurar mesas. Tente atualizar ou use o convite do mestre.</p>}
    {!failed && !rooms.length && <p role="status">{scanning ? 'Procurando mesas na rede…' : 'Nenhuma mesa encontrada. Você pode entrar pelo convite do mestre.'}</p>}
    {rooms.map(room => {
      const mismatch = !!room.version && !compatibleVersion(room.version);
      const VersionIcon = mismatch ? ShieldAlert : room.version ? Check : CircleHelp;
      const PlaceIcon = room.isLocal ? Monitor : RadioTower;
      return <article key={room.url || room.roomCode} className="room-listing">
        <div className="room-sigil" aria-hidden="true"><Castle size={25}/></div>
        <div className="room-identity">
          <p><PlaceIcon size={12}/>{room.online ? 'Pelo link do mestre' : room.isLocal ? 'Neste computador' : 'Na rede'}</p>
          <h4>{room.campaignName}</h4>
          <div className="room-details">
            {room.gmName && <span>Mestre · {room.gmName}</span>}
            <span><Users size={13}/>{room.characterCount} {room.characterCount === 1 ? 'herói' : 'heróis'}</span>
            {room.roomCode && <span title="Código da mesa"><KeyRound size={13}/><code>{room.roomCode}</code></span>}
          </div>
        </div>
        <div className="room-entry">
          <span className={mismatch ? 'room-version-mismatch' : undefined}><VersionIcon size={13}/>
            {mismatch ? `Mesa v${room.version} · Você v${TABLE_VERSION}` : room.version ? `v${room.version} compatível` : 'Versão não informada'}
          </span>
          <button type="button" className="rpg-btn-primary" disabled={mismatch} aria-label={'Entrar em ' + room.campaignName}
            onClick={() => join(room.isLocal ? '' : room.url, room.session)}>{mismatch ? 'Versões diferentes' : 'Entrar'}{!mismatch && <ArrowRight size={14}/>}</button>
        </div>
      </article>;
    })}
  </section>;
}
