interface Props {
  visible: boolean
}

export function MissionPassed({ visible }: Props) {
  if (!visible) return null
  return (
    <div className="passed">
      <p className="passed-kicker">THE OVERLOOK</p>
      <h2>YOU MADE IT</h2>
    </div>
  )
}
