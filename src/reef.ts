import { Container, Rectangle, Sprite, Texture } from 'pixi.js'

export const corals = [
  { name: 'Ruby staghorn', cost: 100, x: 0.26, y: 682 },
  { name: 'Lavender fan', cost: 200, x: 0.74, y: 685 },
  { name: 'Sun trumpets', cost: 300, x: 0.52, y: 623 },
]

export function createCorals(atlas: Texture) {
  const layer = new Container<Sprite>()
  const cell = atlas.width / 2
  for (let i = 0; i < corals.length; i++) {
    const frame = new Rectangle(
      (i % 2) * cell,
      Math.floor(i / 2) * cell,
      cell,
      cell,
    )
    const sprite = layer.addChild(
      new Sprite(new Texture({ source: atlas.source, frame })),
    )
    sprite.anchor.set(0.5, 0.86)
  }
  return layer
}

export class KelpWave {
  private knots: { button: HTMLButtonElement; age: number; lane: number }[] = []
  private duration: number
  private count: number

  constructor(
    stage: number,
    private onClear: () => void,
  ) {
    this.duration = 5 - stage
    this.count = 3 + stage * 2
    for (let i = 0; i < this.count; i++) {
      const button = document.createElement('button')
      button.className = 'kelp'
      button.setAttribute('aria-label', 'Clear kelp')
      button.hidden = true
      const knot = { button, age: -i * 0.55, lane: (i * 2) % this.count }
      this.knots.push(knot)
      button.onclick = () => {
        this.knots.splice(this.knots.indexOf(knot), 1)
        button.remove()
        if (!this.knots.length) this.onClear()
      }
      document.querySelector('#wave')!.append(button)
    }
  }

  update(dt: number) {
    for (const knot of this.knots) {
      knot.age += dt
      if (knot.age >= this.duration) {
        for (const item of this.knots) item.button.remove()
        this.knots = []
        return false
      }
      if (knot.age < 0) continue
      const { button, lane, age } = knot
      button.hidden = false
      const x =
        14 + (72 * lane) / (this.count - 1) + 5 * Math.sin(age * 2 + lane)
      button.style.transform = `translate(${x}vw,${17 + (50 * age) / this.duration}vh) translate(-50%, -50%) rotate(${age}rad)`
    }
    return true
  }
}
