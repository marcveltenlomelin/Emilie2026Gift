import type { HudSnapshot } from '../game/types'
import { Minimap } from './Minimap'

interface Props {
  hud: HudSnapshot
  onMute: () => void
}

export function Hud({ hud, onMute }: Props) {
  if (hud.phase === 'boot' || hud.phase === 'title' || hud.phase === 'reveal') return null
  const clues = hud.clues.filter(Boolean).length

  return (
    <div className="hud">
      <div className="day-hud">
        <span>{hud.dayLabel}</span>
        <span className="sun-ico" aria-hidden>
          ☀
        </span>
        <span>Golden Hour</span>
        <span>Clues: {clues}/4</span>
        <span className="hearts">{'♥'.repeat(hud.hearts)}{'♡'.repeat(Math.max(0, 5 - hud.hearts))}</span>
      </div>

      {hud.turboBanner && <div className="turbo-banner">TURBO COASTAL CRUISE!</div>}
      {hud.toast && !hud.dialogue && <div className="toast">{hud.toast}</div>}

      {hud.fridaPop && !hud.dialogue && (
        <div className="frida-pop">
          <img src="/stardew-portrait-frida.jpg" alt="Frida" />
          <p>{hud.fridaPop.text}</p>
        </div>
      )}

      <Minimap hud={hud} />

      <button className="mute-chip" onClick={onMute}>
        {hud.muted ? 'SOUND OFF' : 'SOUND ON'}
      </button>

      {(hud.phase === 'driving' || hud.phase === 'turbo') && <div className="speedo">{hud.speedMph} MPH</div>}

      {hud.phase !== 'passed' && !hud.dialogue && <div className="mission-sub">{hud.subtitle}</div>}
    </div>
  )
}
