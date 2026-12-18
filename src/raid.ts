import type { MeshPlane } from 'pixi.js'
import { clamp, lasers, raidStages, type Alien, type Swimmer } from './lagoon'
import { laserSound, options, tone } from './audio'

function targetButton(name: string, key: string) {
  const button = document.createElement('button')
  button.className = name
  button.dataset.key = key
  button.setAttribute('aria-keyshortcuts', key)
  button.innerHTML = '<span>' + key + '</span>'
  document.querySelector('#wave')!.append(button)
  return button
}

function drawBeam(x: number, y: number, color: string) {
  const beam = document.createElement('div')
  beam.className = 'beam'
  beam.style.backgroundColor = beam.style.color = color
  beam.style.left = x + 'px'
  beam.style.top = y + 'px'
  if (!options.reduced) {
    beam.style.height = Math.hypot(innerWidth / 2 - x, innerHeight - y) + 'px'
    beam.style.rotate = Math.atan2(x - innerWidth / 2, innerHeight - y) + 'rad'
  }
  document.body.append(beam)
  beam.animate([{ opacity: 1 }, { opacity: 0 }], 160).onfinish = () => beam.remove()
}

export class Raid {
  private button = targetButton('alien', 'A')
  private bolt?: HTMLButtonElement
  private launchIn = 0.55
  private boltX = 0
  private boltY = 0
  private cooldown = 0
  private shielded = false
  private age = 0
  private duration: number
  private remaining: number
  private x: number
  private y = 340
  private recoil = 0
  private maxHits: number

  constructor(
    public target: Swimmer | undefined,
    width: number,
    stage: number,
    public hits: number,
    turtle: boolean,
    private body: MeshPlane,
    readonly kind: Alien,
    readonly laser: (typeof lasers)[number],
    private bite: (fish: Swimmer) => Swimmer | undefined,
    private onHit: () => void,
  ) {
    this.duration = raidStages[stage].seconds * (kind === 'Spitter' ? 0.36 : 1) + (turtle ? 1.5 : 0)
    this.remaining = this.duration
    this.maxHits = raidStages[stage].hits
    this.x = target && target.x < width / 2 ? 0.8 : 0.2
    const button = this.button
    button.dataset.kind = kind
    button.style.setProperty('--segment', (100 * laser.damage) / this.maxHits + '%')
    button.style.setProperty('--beam', laser.color)
    button.insertAdjacentHTML('beforeend', '<strong></strong>')
    this.showHits()
    button.onclick = (e) => this.fire(e)
    button.setAttribute('aria-keyshortcuts', 'A ArrowUp ArrowDown ArrowLeft ArrowRight')
    body.tint = kind === 'Armoured' ? 0x99daff : kind === 'Spitter' ? 0xffae88 : 0xffffff
    body.visible = true
    this.update(0, width)
  }

  private showHits() {
    const health = (100 * this.hits) / this.maxHits
    this.button.style.setProperty('--health', health + '%')
    this.button.setAttribute(
      'aria-label',
      this.kind + (this.shielded ? ' · Shielded' : '') + ' · ' + this.hits + ' health',
    )
  }

  fire(input: MouseEvent | string, button = this.button) {
    if (this.cooldown > 0 || !this.hits || document.hidden) return
    const rect = button.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = 0, dy = 0
    if (typeof input === 'string') {
      dx = input === 'ArrowRight' ? 0.35 : input === 'ArrowLeft' ? -0.35 : 0
      dy = input === 'ArrowDown' ? 0.35 : input === 'ArrowUp' ? -0.35 : 0
    } else if (input.detail) {
      dx = (cx - input.clientX) / rect.width
      dy = (cy - input.clientY) / rect.height
    }
    const blocked = this.shielded && button === this.button
    this.cooldown = blocked ? 0.65 : 0.25
    this.button.classList.add('charging')
    drawBeam(cx - dx * rect.width, cy - dy * rect.height, this.laser.color)
    if (blocked) return tone(95)
    laserSound(this.laser.pitch)
    if (button === this.bolt) {
      this.clearBolt()
      return
    }
    if (this.kind !== 'Spitter' && this.target) {
      // Only the part of the impulse away from the prey buys extra time.
      const width = (900 * innerWidth) / innerHeight
      const awayX = this.x * width - this.target.x
      const awayY = this.y - this.target.y
      const push = (dx * awayX + dy * awayY) / Math.max(1, Math.hypot(awayX, awayY))
      this.remaining = Math.min(this.duration, this.remaining + Math.max(0, push) * 0.65)
      this.x = clamp(this.x + dx * Math.min(0.2, 160 / width), 0.08, 0.92)
      this.y = clamp(this.y + dy * 160, 155, 650)
    }
    this.recoil = 1
    this.hits = Math.max(0, this.hits - this.laser.damage)
    if (!this.hits) {
      this.body.visible = false
      this.button.remove()
      this.clearBolt()
    } else this.showHits()
    this.onHit()
  }

  private clearBolt() {
    this.bolt?.remove()
    this.bolt = undefined
    this.launchIn = 1.15
    this.remaining = this.duration
  }

  private spit(dt: number, width: number, target: Swimmer) {
    if (!this.bolt) {
      this.launchIn -= dt
      if (this.launchIn > 0) return
      const bolt = targetButton('bolt', 'S')
      bolt.setAttribute('aria-label', 'Intercept projectile')
      bolt.onclick = (e) => this.fire(e, bolt)
      this.bolt = bolt
      this.boltX = this.x
      this.boltY = this.y
      tone(175)
    }
    const step = Math.min(1, dt / this.remaining)
    this.boltX += (target.x / width - this.boltX) * step
    this.boltY += (target.y - this.boltY) * step
    this.bolt.style.left = this.boltX * 100 + 'vw'
    this.bolt.style.top = (this.boltY / 900) * 100 + 'vh'
    this.remaining -= dt
    if (this.remaining <= 0) {
      this.clearBolt()
      this.target = this.bite(target)
    }
  }

  update(dt: number, width: number) {
    this.age += dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (!this.cooldown) this.button.classList.remove('charging')
    if (this.kind === 'Armoured') {
      const phase = this.age % 2.6
      this.button.classList.toggle('closing', phase >= 1.3 && phase < 1.65)
      if (this.shielded !== (phase >= 1.65)) {
        this.shielded = !this.shielded
        this.button.classList.toggle('shielded', this.shielded)
        this.showHits()
      }
    }
    if (this.target && this.kind === 'Spitter') {
      this.y = 370 + 125 * Math.sin(this.age * 1.1)
      this.spit(dt, width, this.target)
    } else if (this.target) {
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
    const x = clamp(this.x * width, radius + 4, width - radius - 4)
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
