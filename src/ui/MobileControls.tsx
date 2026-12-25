import { useRef } from 'react'

interface Props {
  visible: boolean
  nearCar: boolean
  driving: boolean
  onStick: (x: number, y: number) => void
  onEnter: (down: boolean) => void
  onHorn: (down: boolean) => void
  onRadio: () => void
}

export function MobileControls({ visible, nearCar, driving, onStick, onEnter, onHorn, onRadio }: Props) {
  const stick = useRef<HTMLDivElement>(null)
  if (!visible) return null

  const handle = (clientX: number, clientY: number) => {
    const el = stick.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (clientX - (r.left + r.width / 2)) / (r.width / 2)
    const y = (clientY - (r.top + r.height / 2)) / (r.height / 2)
    const mag = Math.hypot(x, y) || 1
    const cap = Math.min(1, mag)
    onStick((x / mag) * cap, (y / mag) * cap)
  }

  return (
    <div className="mobile-controls">
      <div
        className="joystick"
        ref={stick}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          handle(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) handle(e.clientX, e.clientY)
        }}
        onPointerUp={() => onStick(0, 0)}
        onPointerCancel={() => onStick(0, 0)}
      >
        <span />
      </div>
      <div className="mobile-actions">
        {nearCar && !driving && (
          <button className="enter-btn" onPointerDown={() => onEnter(true)} onPointerUp={() => onEnter(false)}>
            ENTER CR-V
          </button>
        )}
        {driving && (
          <>
            <button onPointerDown={() => onHorn(true)} onPointerUp={() => onHorn(false)}>
              HORN
            </button>
            <button onClick={onRadio}>RADIO</button>
          </>
        )}
      </div>
    </div>
  )
}
