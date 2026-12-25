import { useEffect, useRef, useState } from 'react'
import { GameEngine } from './game/engine'
import { drawWorld } from './game/render'
import type { HudSnapshot, Phase } from './game/types'
import { Hud } from './ui/Hud'
import { MissionPassed } from './ui/MissionPassed'
import { MobileControls } from './ui/MobileControls'
import { RevealCard } from './ui/RevealCard'
import { TitleScreen } from './ui/TitleScreen'

const EMPTY_HUD: HudSnapshot = {
  phase: 'boot',
  subtitle: '',
  destination: '???',
  cozyStars: 1,
  clues: [null, null, null, null],
  radio: 'sunset',
  muted: false,
  nearCar: false,
  speedMph: 0,
  progress: 0,
  toast: null,
  fridaPop: null,
  turboBanner: false,
  canClaim: false,
  minimap: { player: { x: 0, y: 0 }, heading: 0, route: [], blips: [], startLabel: '2255 N Point St', destLabel: '???' },
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD)
  const [phase, setPhase] = useState<Phase>('boot')
  const [ready, setReady] = useState(false)
  const [muted, setMuted] = useState(false)
  const hudJson = useRef('')

  useEffect(() => {
    const engine = new GameEngine()
    engineRef.current = engine
    engine.phase = 'title'
    const boot = window.setTimeout(() => setReady(true), 2400)

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      engine.resize(w, h, dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    const keys = new Set<string>()
    const syncKeys = () => {
      engine.setInput({
        up: keys.has('KeyW') || keys.has('ArrowUp'),
        down: keys.has('KeyS') || keys.has('ArrowDown'),
        left: keys.has('KeyA') || keys.has('ArrowLeft'),
        right: keys.has('KeyD') || keys.has('ArrowRight'),
        enter: keys.has('KeyE') || keys.has('Space') || keys.has('Enter'),
        horn: keys.has('KeyH'),
        radio: keys.has('KeyR'),
      })
    }
    const down = (e: KeyboardEvent) => {
      keys.add(e.code)
      if (e.key === 'e' || e.key === 'E') keys.add('KeyE')
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter' || e.key === 'e' || e.key === 'E' || e.key === ' ') {
        engine.queueEnter()
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code) || e.key === ' ') e.preventDefault()
      syncKeys()
    }
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code)
      syncKeys()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)

    let last = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      engine.update(dt)
      drawWorld(ctx, engine.renderState())
      const snap = engine.snapshot()
      const json = JSON.stringify({
        phase: snap.phase,
        subtitle: snap.subtitle,
        clues: snap.clues,
        cozy: snap.cozyStars,
        radio: snap.radio,
        muted: snap.muted,
        near: snap.nearCar,
        toast: snap.toast,
        frida: snap.fridaPop?.text,
        turbo: snap.turboBanner,
        claim: snap.canClaim,
        mph: snap.speedMph,
        px: Math.round(snap.minimap.player.x),
        py: Math.round(snap.minimap.player.y),
      })
      if (json !== hudJson.current) {
        hudJson.current = json
        setHud(snap)
        setPhase(snap.phase)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    ;(window as unknown as { __gtc?: GameEngine }).__gtc = engine

    return () => {
      window.clearTimeout(boot)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  const engine = engineRef.current
  const playing = phase !== 'boot' && phase !== 'title' && phase !== 'reveal'
  const driving = phase === 'driving' || phase === 'turbo' || phase === 'passed'

  return (
    <div className="app">
      <canvas ref={canvasRef} className="game-canvas" />
      {(phase === 'boot' || phase === 'title') && (
        <TitleScreen
          loading={!ready}
          muted={muted}
          onPlay={async () => {
            await engine?.startStory()
            setPhase('onfoot')
          }}
          onToggleMute={() => {
            engine?.toggleMute()
            setMuted((m) => !m)
          }}
        />
      )}
      <Hud
        hud={hud}
        onRadio={() => engine?.cycleRadio()}
        onMute={() => {
          engine?.toggleMute()
          setMuted((m) => !m)
        }}
      />
      <MobileControls
        visible={playing}
        nearCar={hud.nearCar}
        driving={driving}
        onStick={(x, y) => engine?.setInput({ stickX: x, stickY: y })}
        onEnter={(down) => {
          engine?.setInput({ enter: down })
          if (down) engine?.queueEnter()
        }}
        onHorn={(down) => engine?.setInput({ horn: down })}
        onRadio={() => engine?.cycleRadio()}
      />
      <MissionPassed visible={phase === 'passed'} canClaim={hud.canClaim} onClaim={() => engine?.claimReward()} />
      <RevealCard
        visible={phase === 'reveal'}
        onReplay={() => {
          engine?.replay()
          setPhase('title')
          setReady(true)
        }}
      />
    </div>
  )
}
