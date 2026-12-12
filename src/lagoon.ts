export const species = [
  { name: 'Veiltail', cost: 50, width: 335, speed: 65, mouth: 0.2, lift: 0.2 },
  { name: 'Rosetail', cost: 30, width: 180, speed: 88, mouth: 0.25, lift: 0 },
  { name: 'Puffer', cost: 60, width: 177, speed: 46, mouth: 0.34, lift: 0 },
  { name: 'Darter', cost: 20, width: 196, speed: 120, mouth: 0.28, lift: 0 },
]
export const initial = [3, 1, 2, 3, 1, 0, 0]
export const limit = 16
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))
const random = (min: number, max: number) => min + Math.random() * (max - min)
export type Point = { x: number; y: number }
export type Drop = Point & { age: number }

export class Swimmer {
  phase = random(0, 6)
  bite = 0
  vy = 0
  turn = 0
  target: Point
  vx: number
  facing: number
  constructor(
    public kind: number,
    public x: number,
    public y: number,
    public size: number,
    dir: number,
  ) {
    this.vx = dir * species[kind].speed
    this.facing = dir
    this.target = { x: x + dir * 230, y: y + random(-60, 60) }
  }

  swim(dt: number, width: number, meal: Drop | undefined, scale: number) {
    const type = species[this.kind]
    const length = type.width * this.size * scale
    this.bite = Math.max(0, this.bite - dt)
    this.turn = Math.max(0, this.turn - dt)
    const chase = !!meal
    if (
      Math.hypot(this.target.x - this.x, this.target.y - this.y) < 60 ||
      this.target.x < 0 ||
      this.target.x > width
    ) {
      this.target = {
        x: random(width * 0.13, width * 0.87),
        y: random(135, 585),
      }
    }
    const goal = chase ? meal : this.target
    const clearance = length * (type.mouth + 0.16)
    let dir = Math.sign(goal.x - this.x) || this.facing
    if (chase && goal.x < clearance) dir = -1
    if (chase && goal.x > width - clearance) dir = 1
    const dx = goal.x - this.x - (chase ? dir * length * type.mouth : 0)
    const dy = goal.y - this.y + (chase ? type.lift * length : 0)
    const speed = chase
      ? 295
      : type.speed * (1 + 0.24 * Math.sin(this.phase * 0.55))
    const gain = speed / Math.max(55, Math.hypot(dx, dy))
    const ease = 1 - Math.exp(-dt * (chase ? 7 : 2))
    this.vx += (dx * gain - this.vx) * ease
    this.vy += (dy * gain - this.vy) * ease
    if (
      !this.turn &&
      (chase ? dir !== this.facing : this.vx * this.facing < -8)
    ) {
      this.facing *= -1
      this.turn = 0.36
    }
    this.x = clamp(this.x + this.vx * dt, length * 0.16, width - length * 0.16)
    this.y = clamp(this.y + this.vy * dt, 56, 710)
    this.phase += dt * (2.2 + Math.hypot(this.vx, this.vy) * 0.019)
    if (chase && Math.hypot(dx, dy) < 26 && this.turn < 0.18) {
      this.bite = 0.65
      this.target = { x: width * 0.5, y: random(160, 490) }
      return meal
    }
  }
}
