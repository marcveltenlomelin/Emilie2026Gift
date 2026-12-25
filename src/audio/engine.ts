import type { RadioId } from '../game/types'

type Station = Exclude<RadioId, 'mute'>

interface Voice {
  stop: () => void
}

export class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private radioGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private radioVoice: Voice | null = null
  private engineVoice: Voice | null = null
  muted = false
  unlocked = false

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.radioGain = this.ctx.createGain()
      this.sfxGain = this.ctx.createGain()
      this.radioGain.gain.value = 0.16
      this.sfxGain.gain.value = 0.55
      this.radioGain.connect(this.master)
      this.sfxGain.connect(this.master)
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    this.unlocked = true
    this.applyMute()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyMute()
  }

  setRadio(station: RadioId): void {
    this.stopRadio()
    if (!this.muted && station !== 'mute' && this.unlocked) this.startRadio(station)
  }

  startEngine(): void {
    if (!this.ctx || !this.sfxGain || this.engineVoice) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    osc.type = 'sawtooth'
    osc2.type = 'triangle'
    osc.frequency.value = 62
    osc2.frequency.value = 124
    filter.type = 'lowpass'
    filter.frequency.value = 420
    gain.gain.value = 0.0001
    osc.connect(filter)
    osc2.connect(filter)
    filter.connect(gain)
    gain.connect(this.sfxGain)
    osc.start()
    osc2.start()
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.25)
    this.engineVoice = {
      stop: () => {
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2)
        osc.stop(ctx.currentTime + 0.25)
        osc2.stop(ctx.currentTime + 0.25)
      },
    }
    this.engineNodes = { osc, osc2, filter, gain }
  }

  private engineNodes: { osc: OscillatorNode; osc2: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null

  setEngineSpeed(mph: number, turbo: boolean): void {
    if (!this.engineNodes || !this.ctx) return
    const t = this.ctx.currentTime
    const base = 58 + mph * 0.55 + (turbo ? 18 : 0)
    this.engineNodes.osc.frequency.setTargetAtTime(base, t, 0.08)
    this.engineNodes.osc2.frequency.setTargetAtTime(base * 2.02, t, 0.08)
    this.engineNodes.filter.frequency.setTargetAtTime(380 + mph * 4, t, 0.1)
  }

  stopEngine(): void {
    this.engineVoice?.stop()
    this.engineVoice = null
    this.engineNodes = null
  }

  footstep(): void {
    this.blip(180, 0.04, 'triangle', 0.05)
  }

  blipTalk(): void {
    this.blip(420 + Math.random() * 80, 0.04, 'square', 0.04)
  }

  door(): void {
    this.noiseBurst(0.12, 900, 0.18)
    this.blip(140, 0.08, 'square', 0.08)
  }

  engineStart(): void {
    if (!this.ctx || !this.sfxGain) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(40, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.45)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55)
    osc.connect(gain)
    gain.connect(this.sfxGain)
    osc.start()
    osc.stop(ctx.currentTime + 0.56)
  }

  horn(): void {
    this.blip(392, 0.18, 'square', 0.12)
    this.blip(494, 0.18, 'square', 0.1)
  }

  doubleHonk(): void {
    this.blip(440, 0.1, 'square', 0.12)
    window.setTimeout(() => this.blip(554, 0.12, 'square', 0.11), 110)
  }

  boost(): void {
    this.arp([330, 440, 554, 740], 0.05, 0.1)
    this.noiseBurst(0.12, 1800, 0.08)
  }

  hyperBoost(): void {
    this.arp([220, 330, 440, 659, 880, 1174], 0.045, 0.12)
    this.noiseBurst(0.22, 2400, 0.12)
    this.blip(110, 0.28, 'sawtooth', 0.1)
  }

  shutter(): void {
    this.noiseBurst(0.05, 3200, 0.16)
    this.blip(1800, 0.04, 'square', 0.06)
    window.setTimeout(() => this.blip(240, 0.08, 'triangle', 0.08), 40)
  }

  firework(): void {
    this.noiseBurst(0.18, 900, 0.1)
    this.arp([523, 784, 1046], 0.06, 0.08)
  }

  radioClick(): void {
    this.blip(880, 0.05, 'square', 0.06)
    this.blip(1320, 0.04, 'triangle', 0.04)
  }

  swoosh(): void {
    this.noiseBurst(0.16, 1400, 0.08)
  }

  clue(): void {
    this.arp([523, 659, 784, 1046], 0.09, 0.12)
  }

  treat(): void {
    this.arp([660, 880], 0.07, 0.1)
  }

  bark(): void {
    if (!this.ctx || !this.sfxGain) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(520, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.09)
    gain.gain.setValueAtTime(0.12, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12)
    osc.connect(gain)
    gain.connect(this.sfxGain)
    osc.start()
    osc.stop(ctx.currentTime + 0.13)
    window.setTimeout(() => this.blip(610, 0.07, 'square', 0.08), 90)
  }

  bump(): void {
    this.noiseBurst(0.1, 300, 0.16)
    this.horn()
  }

  fanfare(): void {
    this.arp([392, 523, 659, 784, 1046, 1318], 0.12, 0.16)
  }

  private applyMute(): void {
    if (!this.master || !this.ctx) return
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.03)
  }

  private startRadio(station: Station): void {
    if (!this.ctx || !this.radioGain) return
    const ctx = this.ctx
    const gain = this.radioGain
    const nodes: AudioNode[] = []
    const timers: number[] = []

    const schedule = (pattern: number[], step: number, wave: OscillatorType, volume: number, bass = false) => {
      let i = 0
      const tick = () => {
        if (!this.ctx) return
        const freq = pattern[i % pattern.length]
        i += 1
        if (freq <= 0) return
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        const f = ctx.createBiquadFilter()
        osc.type = wave
        osc.frequency.value = freq
        f.type = bass ? 'lowpass' : 'bandpass'
        f.frequency.value = bass ? 280 : freq * 1.4
        g.gain.setValueAtTime(0.0001, ctx.currentTime)
        g.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + step * 0.9)
        osc.connect(f)
        f.connect(g)
        g.connect(gain)
        osc.start()
        osc.stop(ctx.currentTime + step)
        nodes.push(osc, g, f)
      }
      tick()
      timers.push(window.setInterval(tick, step * 1000))
    }

    if (station === 'sunset') {
      schedule([196, 0, 247, 294, 0, 247, 220, 0], 0.32, 'triangle', 0.06, true)
      schedule([392, 494, 587, 494, 440, 392, 330, 392], 0.32, 'sine', 0.045)
      schedule([784, 0, 740, 0, 659, 0, 587, 0], 0.64, 'triangle', 0.028)
    } else if (station === 'outrun') {
      schedule([110, 110, 146, 146, 130, 130, 164, 164], 0.14, 'sawtooth', 0.07, true)
      schedule([440, 554, 659, 554, 494, 587, 740, 587], 0.14, 'square', 0.032)
      schedule([880, 0, 988, 1174, 0, 988, 880, 740], 0.28, 'triangle', 0.03)
    } else {
      schedule([523, 0, 659, 784, 0, 659, 587, 523], 0.22, 'triangle', 0.045)
      schedule([1046, 1318, 1568, 1318, 1174, 1046, 988, 1046], 0.22, 'sine', 0.03)
      schedule([262, 0, 330, 0, 294, 0, 247, 0], 0.44, 'sine', 0.05, true)
    }

    this.radioVoice = {
      stop: () => {
        timers.forEach((id) => window.clearInterval(id))
        nodes.forEach((n) => {
          try {
            if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') (n as OscillatorNode).stop()
          } catch {
            /* already stopped */
          }
        })
      },
    }
  }

  private stopRadio(): void {
    this.radioVoice?.stop()
    this.radioVoice = null
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.sfxGain) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(vol, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    osc.connect(gain)
    gain.connect(this.sfxGain)
    osc.start()
    osc.stop(ctx.currentTime + dur + 0.02)
  }

  private arp(freqs: number[], step: number, vol: number): void {
    freqs.forEach((f, i) => {
      window.setTimeout(() => this.blip(f, step * 1.4, 'triangle', vol), i * step * 1000)
    })
  }

  private noiseBurst(dur: number, cutoff: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return
    const ctx = this.ctx
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(vol, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.sfxGain)
    src.start()
  }
}

export const RADIO_LABELS: Record<RadioId, string> = {
  sunset: 'FM 101 · Sunset Lo-Fi',
  outrun: 'FM 94 · OutRun Synth',
  holiday: 'FM 12.25 · Holiday Bells',
  mute: 'RADIO OFF',
}

export const RADIO_ORDER: RadioId[] = ['sunset', 'outrun', 'holiday', 'mute']
