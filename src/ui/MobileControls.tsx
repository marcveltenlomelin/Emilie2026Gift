interface Props {
  visible: boolean
  nearCar: boolean
  nearChest: boolean
  driving: boolean
  honk: boolean
  boost: boolean
  snap: boolean
  biscuit: boolean
  packedReady: boolean
  onStick: (x: number, y: number) => void
  onEnter: (down: boolean) => void
  onHonk: (down: boolean) => void
  onBoost: (down: boolean) => void
  onSnap: () => void
}

export function MobileControls({
  visible,
  nearCar,
  nearChest,
  driving,
  honk,
  boost,
  snap,
  biscuit,
  packedReady,
  onStick,
  onEnter,
  onHonk,
  onBoost,
  onSnap,
}: Props) {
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
        {biscuit && (
          <button className="enter-btn" onPointerDown={() => onHonk(true)} onPointerUp={() => onHonk(false)}>
            BISCUIT
          </button>
        )}
        {honk && (
          <button className="enter-btn" onPointerDown={() => onHonk(true)} onPointerUp={() => onHonk(false)}>
            HONK!
          </button>
        )}
        {snap && (
          <button className="enter-btn" onClick={onSnap}>
            SNAP!
          </button>
        )}
        {boost && (
          <button className="enter-btn" onPointerDown={() => onBoost(true)} onPointerUp={() => onBoost(false)}>
            BOOST
          </button>
        )}
        {(nearCar || nearChest || (!driving && packedReady) || driving) && (
          <button className="enter-btn" onPointerDown={() => onEnter(true)} onPointerUp={() => onEnter(false)}>
            {nearChest ? 'UNWRAP' : nearCar ? 'HOP IN' : driving ? 'E' : packedReady ? 'GET IN' : 'E'}
          </button>
        )}
      </div>
    </div>
  )
}
