import { useEffect, useRef, useState } from 'react'
import { GameEngine } from './game/engine'
import { drawWorld } from './game/render'
import type { HudSnapshot, Phase } from './game/types'
import { DialogueBox } from './ui/DialogueBox'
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
  nearChest: false,
  speedMph: 0,
  progress: 0,
  toast: null,
  fridaPop: null,
  turboBanner: false,
  canClaim: false,
  dialogue: null,
  dayLabel: 'Fri. Dec 25',
  hearts: 1,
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
    const boot = window.setTimeout(() => setReady(true), 900)

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = w
      canvas.height = h
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      engine.resize(w, h, 1)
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

    const params = new URLSearchParams(window.location.search)
    const scene = params.get('scene')

    let last = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const dt = Math.max(0, (now - last) / 1000)
      last = now
      engine.update(dt)
      drawWorld(ctx, engine.renderState())
      const snap = engine.snapshot()
      const json = JSON.stringify({
        phase: snap.phase,
        subtitle: snap.subtitle,
        clues: snap.clues,
        cozy: snap.cozyStars,
        muted: snap.muted,
        near: snap.nearCar,
        chest: snap.nearChest,
        toast: snap.toast,
        frida: snap.fridaPop?.text,
        turbo: snap.turboBanner,
        dialogue: snap.dialogue?.text,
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

    const api = engine as GameEngine & {
      debugScene?: (name: string) => void
    }
    api.debugScene = (name: string) => {
      engine.phase = 'onfoot'
      engine.dialogue = null
      engine.dialogueQueue = []
      if (name === 'foot') return
      if (name === 'palace') engine.jumpTo(0.16)
      if (name === 'bridge') engine.jumpTo(0.32)
      if (name === 'turbo') engine.jumpTo(0.62)
      if (name === 'arrive') engine.jumpArrive()
      if (name === 'reveal') {
        engine.jumpArrive()
        engine.dialogue = null
        engine.dialogueQueue = []
        engine.phase = 'reveal'
      }
    }
    ;(window as unknown as { __gtc?: GameEngine }).__gtc = engine

    if (scene) {
      window.setTimeout(() => api.debugScene?.(scene), 400)
    }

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
        onMute={() => {
          engine?.toggleMute()
          setMuted((m) => !m)
        }}
      />
      <DialogueBox
        line={hud.dialogue}
        onAdvance={() => {
          engine?.queueEnter()
        }}
      />
      <MobileControls
        visible={playing}
        nearCar={hud.nearCar}
        nearChest={hud.nearChest}
        driving={driving}
        onStick={(x, y) => engine?.setInput({ stickX: x, stickY: y })}
        onEnter={(down) => {
          engine?.setInput({ enter: down })
          if (down) engine?.queueEnter()
        }}
      />
      <MissionPassed visible={phase === 'passed'} />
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
