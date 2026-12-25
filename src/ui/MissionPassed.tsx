interface Props {
  visible: boolean
  canClaim: boolean
  onClaim: () => void
}

export function MissionPassed({ visible, canClaim, onClaim }: Props) {
  if (!visible) return null
  return (
    <div className="passed">
      <p className="passed-kicker">CHRISTMAS GETAWAY UNLOCKED</p>
      <h2>MISSION PASSED!</h2>
      <p className="passed-respect">+1000 RESPECT · 5-STAR COZY LEVEL</p>
      {canClaim && (
        <button className="play-btn" onClick={onClaim}>
          CLAIM REWARD
        </button>
      )}
    </div>
  )
}
