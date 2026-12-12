import type { MeshPlane } from 'pixi.js'
import { clamp, raidStages, type Drop, type Swimmer } from './lagoon'
import { options } from './audio'

export class Raid {
  private button = document.createElement('button')
  private age = 0
  private duration: number
  private remaining: number
  private x: number
  private y = 340
  private recoil = 0
  private maxHits: number

  constructor(
    private target: Swimmer | undefined,
    width: number,
    stage: number,
    public hits: number,
    turtle: boolean,
    private body: MeshPlane,
    bubbles: Drop[],
    private bite: (fish: Swimmer) => Swimmer | undefined,
    onHit: () => void,
  ) {
    this.duration = raidStages[stage].seconds + (turtle ? 1.5 : 0)
    this.remaining = this.duration
    this.maxHits = raidStages[stage].hits
    this.x = target && target.x < width / 2 ? 0.8 : 0.2
    const button = this.button
    button.className = 'alien'
    button.dataset.key = 'A'
    button.setAttribute('aria-keyshortcuts', 'A')
    button.innerHTML = '<span>A</span>'
    button.style.setProperty('--segment', 100 / this.maxHits + '%')
    this.showHits()
    button.onclick = () => {
      this.recoil = 1
      if (!options.reduced) {
        const spread = body.texture.width * body.scale.x * 0.25
        for (const side of [-1, 1])
          bubbles.push({ x: body.x + side * spread, y: body.y, age: 0 })
      }
      if (--this.hits === 0) {
        body.visible = false
        button.remove()
      } else this.showHits()
      onHit()
    }
    document.querySelector('#wave')!.append(button)
    body.visible = true
    this.update(0, width)
  }

  private showHits() {
    const health = (100 * this.hits) / this.maxHits
    this.button.style.setProperty('--health', health + '%')
    this.button.setAttribute(
      'aria-label',
      'Repel alien · ' + this.hits + (this.hits === 1 ? ' tap left' : ' taps left'),
    )
  }

  update(dt: number, width: number) {
    this.age += dt
    if (this.target) {
      const step = Math.min(1, dt / this.remaining)
      this.x += (this.target.x / width - this.x) * step
      this.y += (this.target.y - this.y) * step
      this.remaining -= dt
      if (this.remaining <= 0) {
        this.target = this.bite(this.target)
        this.remaining = this.duration
      }
    } else {
      this.x += (0.5 + 0.28 * Math.sin(this.age) - this.x) * dt
      this.y += (360 - this.y) * dt
    }
    this.button.classList.toggle('prowling', !this.target)
    this.recoil = Math.max(0, this.recoil - dt * 5)
    const rise = options.reduced ? 0 : Math.max(0, 1 - this.age / 0.85) ** 3
    const phase = options.reduced ? 0 : this.age * 6
    const kick = options.reduced ? 0 : this.recoil
    const size = clamp(0.25 * Math.min(innerWidth, innerHeight), 96, 230)
    const radius = size * 450 / innerHeight
    const x = clamp(this.x * width, radius * 0.7, width - radius * 0.7)
    const y = clamp(
      this.y + rise * 220 + 10 * Math.sin(phase),
      105 + radius,
      700 - radius,
    )
    const style = this.button.style
    style.left = (x / width) * 100 + 'vw'
    style.top = (y / 900) * 100 + 'vh'
    style.width = size + 'px'
    style.setProperty('--remaining', (this.remaining / this.duration) * 100 + '%')

    const body = this.body
    body.position.set(x, y - kick * radius * 0.2)
    body.rotation = 0.06 * Math.sin(phase / 2) + kick * 0.13
    body.alpha = 1 - rise * 0.65
    body.blendMode = kick > 0.56 ? 'screen' : 'normal'
    const scale = (2 * radius / body.texture.width) * (1 - rise * 0.6)
    const pulse = 0.04 * Math.sin(phase) + kick * 0.12
    body.scale.set(scale * (1 + pulse), scale * (1 - pulse))

    const { positions, uvs } = body.geometry
    for (let i = 0; i < positions.length; i += 2) {
      const u = uvs[i]
      const v = uvs[i + 1]
      const arm = Math.max(0, (v - 0.49) * 2)
      const fin =
        Math.max(0, Math.abs(u - 0.5) * 4 - 1) * clamp((0.56 - v) * 12, 0, 1)
      const curl = phase - v * 7 + u * 9
      positions[i] = body.texture.width * (u + arm * 0.055 * Math.sin(curl))
      positions[i + 1] =
        body.texture.height *
        (v + arm * 0.035 * Math.cos(curl) + fin * 0.06 * Math.sin(phase - v * 5))
    }
    body.geometry.getBuffer('aPosition').update()
  }
}
