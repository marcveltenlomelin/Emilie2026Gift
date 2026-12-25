import type { HudSnapshot } from '../game/types'

interface Props {
  hud: HudSnapshot
  onMute: () => void
}

export function Hud({ hud, onMute }: Props) {
  if (hud.phase === 'boot' || hud.phase === 'title' || hud.phase === 'reveal') return null
  const clues = hud.clues.filter(Boolean).length

  return (
    <div className="hud">
      <div className="location-pill">{hud.location}</div>

      <div className="day-hud">
        <span>{hud.dayLabel}</span>
        <span>Score {hud.score}</span>
        <span>Combo x{hud.combo}</span>
        <span>Clues {clues}/4</span>
        {hud.odometer > 0 && <span>{hud.odometer} MI</span>}
        <button className="hud-mute" onClick={onMute}>
          {hud.muted ? 'SOUND: OFF' : 'SOUND: ON'}
        </button>
      </div>

      {hud.phase === 'onfoot' && (
        <div className="pack-check">[{hud.packed}/3 PACKED]{hud.caffeine > 0 ? '  CAFFEINE ZOOM!' : ''}</div>
      )}

      {hud.turboBanner && <div className="turbo-banner">HIGHWAY 1 TURBO DRIFT! 15 MI → 155 MI</div>}

      {hud.toast && <div className="toast">{hud.toast}</div>}

      {hud.fridaPop && !hud.dialogue && (
        <div className="frida-pop">
          <img src="/stardew-portrait-frida.jpg" alt="Frida" />
          <p>{hud.fridaPop.text}</p>
        </div>
      )}

      {hud.phase !== 'passed' && !hud.dialogue && !hud.fridaPop && !hud.turboBanner && !hud.toast && (
        <div className="mission-sub">{hud.subtitle}</div>
      )}
    </div>
  )
}
