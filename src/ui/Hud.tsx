import { RADIO_LABELS } from '../audio/engine'
import type { HudSnapshot } from '../game/types'
import { Minimap } from './Minimap'

interface Props {
  hud: HudSnapshot
  onRadio: () => void
  onMute: () => void
}

export function Hud({ hud, onRadio, onMute }: Props) {
  if (hud.phase === 'boot' || hud.phase === 'title' || hud.phase === 'reveal') return null

  return (
    <div className="hud">
      <div className="clue-row">
        {hud.clues.map((clue, i) => (
          <div key={i} className={`clue-pill ${clue ? 'open' : ''}`}>
            {clue ?? `CLUE ${i + 1}`}
          </div>
        ))}
      </div>

      <div className="stars" aria-label="Cozy level">
        <span>COZY LEVEL</span>
        <div>
          {Array.from({ length: 5 }, (_, i) => (
            <b key={i} className={i < hud.cozyStars ? 'on' : ''}>
              ★
            </b>
          ))}
        </div>
      </div>

      {hud.turboBanner && <div className="turbo-banner">HIGHWAY 1 NORTH · TURBO COASTAL CRUISE</div>}
      {hud.toast && <div className="toast">{hud.toast}</div>}

      {hud.fridaPop && (
        <div className="frida-pop">
          <img src="/assets/frida-portrait.jpg" alt="Frida" />
          <p>{hud.fridaPop.text}</p>
        </div>
      )}

      <Minimap hud={hud} />

      <div className="radio">
        <button onClick={onRadio}>{RADIO_LABELS[hud.radio]}</button>
        <button className="mute" onClick={onMute}>
          {hud.muted ? 'UNMUTE' : 'MUTE'}
        </button>
        <small>R to switch · H to horn</small>
      </div>

      {(hud.phase === 'driving' || hud.phase === 'turbo') && <div className="speedo">{hud.speedMph} MPH</div>}

      {hud.phase !== 'passed' && <div className="mission-sub">{hud.subtitle}</div>}
    </div>
  )
}
