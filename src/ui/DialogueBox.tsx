import type { DialogueLine } from '../game/types'

const PORTRAITS = {
  marc: '/stardew-portrait-marc.jpg',
  frida: '/stardew-portrait-frida.jpg',
  emilie: '/stardew-portrait-emilie.jpg',
}

const NAMES = {
  marc: 'Marc',
  frida: 'Frida',
  emilie: 'Emilie',
}

interface Props {
  line: DialogueLine | null
  onAdvance: () => void
}

export function DialogueBox({ line, onAdvance }: Props) {
  if (!line) return null
  return (
    <button className="dialogue" onClick={onAdvance} type="button">
      <img className="dialogue-portrait" src={PORTRAITS[line.speaker]} alt={NAMES[line.speaker]} />
      <div className="dialogue-body">
        <strong>{NAMES[line.speaker]}</strong>
        <p>{line.text}</p>
        <span className="dialogue-hint">E / tap</span>
      </div>
    </button>
  )
}
