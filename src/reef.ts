import { Container, Rectangle, Sprite, Texture } from 'pixi.js'

export const corals = [
  { name: 'Ruby staghorn', cost: 300, x: 0.26, y: 682 },
  { name: 'Lavender fan', cost: 1200, x: 0.74, y: 685 },
  { name: 'Sun trumpets', cost: 4000, x: 0.52, y: 623 },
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

export const tides = [15, 30, 50]

export class Wave {
  private targets: {
    button: HTMLButtonElement
    age: number
    lane: number
    red: boolean
  }[] = []
  private duration: number
  private count: number

  constructor(
    stage: number,
    readonly grotto: boolean,
    turtle: boolean,
    private finish: (won: boolean) => void,
  ) {
    this.duration = (grotto ? 4 - stage * 0.65 : 5 - stage) + (turtle ? 1.5 : 0)
    this.count = (grotto ? 7 : 3) + stage * 2
    for (let i = 0; i < this.count; i++) {
      const button = document.createElement('button')
      const red =
        grotto &&
        i !== this.count - 1 &&
        (i % 3 === 1 || (stage === 2 && i === 5))
      button.className = grotto ? (red ? 'jelly red' : 'jelly') : 'kelp'
      const key = 'ASDFGHJKLQW'[i]
      button.dataset.key = key
      button.setAttribute('aria-keyshortcuts', key)
      const badge = document.createElement('span')
      badge.textContent = red ? '×' : key
      button.append(badge)
      button.setAttribute(
        'aria-label',
        grotto
          ? red
            ? 'Avoid red jellyfish'
            : 'Guide blue jellyfish'
          : 'Clear kelp',
      )
      button.hidden = true
      const target = {
        button,
        age: -i * (grotto ? 0.47 : 0.55),
        lane: (i * 2) % this.count,
        red,
      }
      this.targets.push(target)
      button.onclick = () => {
        if (red) return this.end(false)
        this.targets.splice(this.targets.indexOf(target), 1)
        button.remove()
        if (this.targets.every((t) => t.red)) this.end(true)
      }
      document.querySelector('#wave')!.append(button)
    }
  }

  private end(won: boolean) {
    for (const item of this.targets) item.button.remove()
    this.targets = []
    this.finish(won)
  }

  update(dt: number, reduced: boolean) {
    for (const target of this.targets) {
      target.age += dt
      const { button, lane, age, red } = target
      if (age < 0) continue
      if (age >= this.duration) {
        if (!red) return this.end(false)
        button.hidden = true
        continue
      }
      button.hidden = false
      const x =
        14 +
        (72 * lane) / (this.count - 1) +
        (reduced ? 0 : 5 * Math.sin(age * 2 + lane))
      const y = this.grotto
        ? 66 - (48 * age) / this.duration
        : 17 + (50 * age) / this.duration
      const motion = reduced
        ? ''
        : this.grotto
          ? 'scaleY(' + (1 + 0.1 * Math.sin(age * 7)) + ')'
          : 'rotate(' + 0.2 * Math.sin(age * 3) + 'rad)'
      button.style.transform =
        'translate(' + x + 'vw,' + y + 'vh) translate(-50%, -50%) ' + motion
    }
  }
}
