import type { HudSnapshot } from '../game/types'

interface Props {
  hud: HudSnapshot
  onMute: () => void
  onRadio: () => void
  onSnap: () => void
}

const STOPS = ['SF Marina', 'Palace', 'Golden Gate', 'Hwy 1', '???']

export function Hud({ hud, onMute, onRadio, onSnap }: Props) {
  if (hud.phase === 'boot' || hud.phase === 'title' || hud.phase === 'reveal') return null
  const clues = hud.clues.filter(Boolean).length
  const racing = hud.phase === 'driving' || hud.phase === 'turbo'
  const showMap = hud.location !== '??? Coastal Overlook'
  const dot = Math.min(4, hud.routeStop + hud.routeProgress)

  return (
    <div className="hud">
      <div className="location-pill">{hud.location}</div>

      <button className="radio-pill" onClick={onRadio} type="button">
        <span className="eq" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        {hud.radioLabel}
      </button>

      <div className="day-hud">
        <span>{hud.dayLabel}</span>
        <span>Score {hud.score}</span>
        <span>Combo x{hud.combo}</span>
        <span>Clues {clues}/4</span>
        {hud.odometer > 0 && <span>{hud.odometer} MI</span>}
        {hud.polaroid && <span className="polaroid-badge">POLAROID</span>}
        <button className="hud-mute" onClick={onMute}>
          {hud.muted ? 'SOUND: OFF' : 'SOUND: ON'}
        </button>
      </div>

      {hud.phase === 'onfoot' && (
        <div className="pack-check">
          {hud.chase ? 'CATCH FRIDA!' : `[${hud.packed}/3 PACKED]`}
          {hud.caffeine > 0 ? '  CAFFEINE ZOOM!' : ''}
        </div>
      )}

      {hud.turboBanner && <div className="turbo-banner">HIGHWAY 1 TURBO DRIFT! 15 MI → 155 MI</div>}
      {hud.curveSign && <div className="curve-sign">{hud.curveSign}</div>}
      {hud.hintCard && <div className="hint-card">{hud.hintCard}</div>}
      {hud.toast && <div className="toast">{hud.toast}</div>}

      {hud.fridaPop && !hud.dialogue && (
        <div className="frida-pop">
          <img src="/stardew-portrait-frida.jpg" alt="Frida" />
          <p>{hud.fridaPop.text}</p>
        </div>
      )}

      {hud.phase !== 'passed' && !hud.dialogue && !hud.fridaPop && !hud.turboBanner && !hud.toast && !hud.hintCard && !hud.curveSign && (
        <div className="mission-sub">{hud.subtitle}</div>
      )}

      {showMap && (
        <div className="route-map">
          <div className="route-track">
            <i className="route-dot" style={{ left: `${(dot / 4) * 100}%` }} />
          </div>
          <div className="route-labels">
            {STOPS.map((stop) => (
              <span key={stop}>{stop}</span>
            ))}
          </div>
        </div>
      )}

      {racing && (hud.location === 'Golden Gate Bridge' || hud.location === 'Highway 1 · Turbo') && (
        <div className="speedo-block">
          <div className="speedo">{hud.speedMph} MPH</div>
          {hud.location === 'Golden Gate Bridge' && (
            <div className="nitro">
              <span>NITRO {Math.round(hud.nitro)}%</span>
              <b>
                <i style={{ width: `${hud.nitro}%` }} />
              </b>
            </div>
          )}
        </div>
      )}

      {hud.snapHint && (
        <button className="snap-btn" onClick={onSnap} type="button">
          SNAP!
        </button>
      )}

      {hud.polaroidFlash && <div className="camera-flash" />}
    </div>
  )
}
