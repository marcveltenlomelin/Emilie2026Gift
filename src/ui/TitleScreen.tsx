interface Props {
  loading: boolean
  muted: boolean
  onPlay: () => void
  onToggleMute: () => void
}

export function TitleScreen({ loading, muted, onPlay, onToggleMute }: Props) {
  return (
    <div className="title-screen">
      <div className="title-art" />
      <div className="title-vignette" />
      <div className="title-content">
        <div className="wood-banner">
          <p className="eyebrow">A CHRISTMAS ROAD TRIP</p>
          <h1 className="logo">
            <span>HIGHWAY 1</span>
            <span>HOLIDAY</span>
          </h1>
          <p className="subtitle">San Francisco to ???</p>
        </div>
        {loading ? (
          <p className="tip">Packing the CR-V...</p>
        ) : (
          <div className="title-actions">
            <button className="play-btn" onClick={onPlay}>
              START JOURNEY
            </button>
            <button className="ghost-btn" onClick={onToggleMute}>
              SOUND: {muted ? 'OFF' : 'ON'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
