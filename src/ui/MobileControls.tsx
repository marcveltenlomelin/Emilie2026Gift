interface Props {
  visible: boolean
  nearCar: boolean
  nearChest: boolean
  driving: boolean
  onStick: (x: number, y: number) => void
  onEnter: (down: boolean) => void
}

export function MobileControls({ visible, nearCar, nearChest, driving, onStick, onEnter }: Props) {
  if (!visible) return null

  const press = (x: number, y: number) => onStick(x, y)
  const release = () => onStick(0, 0)

  return (
    <div className="mobile-controls">
      <div className="dpad">
        <button className="dpad-up" onPointerDown={() => press(0, -1)} onPointerUp={release} onPointerCancel={release}>
          ▲
        </button>
        <button className="dpad-left" onPointerDown={() => press(-1, 0)} onPointerUp={release} onPointerCancel={release}>
          ◀
        </button>
        <button className="dpad-right" onPointerDown={() => press(1, 0)} onPointerUp={release} onPointerCancel={release}>
          ▶
        </button>
        <button className="dpad-down" onPointerDown={() => press(0, 1)} onPointerUp={release} onPointerCancel={release}>
          ▼
        </button>
      </div>
      <div className="mobile-actions">
        {(nearCar || nearChest || driving) && (
          <button className="enter-btn" onPointerDown={() => onEnter(true)} onPointerUp={() => onEnter(false)}>
            {nearChest ? 'OPEN' : nearCar ? 'GET IN' : 'E'}
          </button>
        )}
      </div>
    </div>
  )
}
