// Each species has one trait: digest is seconds between meals, growth multiplies
// size gained per meal, pearls is pearls per meal and golden fish drop mature
// pearls from their first meal.
export const species = [
  {
    name: 'Veiltail',
    trait: 'Gold from the start',
    digest: 3,
    growth: 1,
    pearls: 1,
    golden: true,
    cost: 50,
    width: 335,
    speed: 65,
    mouth: 0.14,
    lift: 0.13,
    beat: 2.1,
    drift: 12,
    turnTime: 0.64,
  },
  {
    name: 'Rosetail',
    trait: 'Grows twice as fast',
    digest: 3,
    growth: 2,
    pearls: 1,
    golden: false,
    cost: 30,
    width: 180,
    speed: 88,
    mouth: 0.19,
    lift: 0,
    beat: 3.6,
    drift: 38,
    turnTime: 0.48,
  },
  {
    name: 'Puffer',
    trait: 'Two pearls a meal',
    digest: 3,
    growth: 1,
    pearls: 2,
    golden: false,
    cost: 60,
    width: 177,
    speed: 46,
    mouth: 0.27,
    lift: 0.018,
    beat: 4.2,
    drift: 26,
    turnTime: 0.78,
  },
  {
    name: 'Darter',
    trait: 'Digests in 1.5s',
    digest: 1.5,
    growth: 1,
    pearls: 1,
    golden: false,
    cost: 20,
    width: 196,
    speed: 120,
    mouth: 0.25,
    lift: 0,
    beat: 4.8,
    drift: 8,
    turnTime: 0.36,
  },
  {
    name: 'Lanternfish',
    trait: 'Glow makes moon pearls',
    digest: 3,
    growth: 1,
    pearls: 1,
    golden: false,
    cost: 100,
    width: 188,
    speed: 60,
    mouth: 0.23,
    lift: 0,
    beat: 2.8,
    drift: 23,
    turnTime: 0.6,
  },
  {
    name: 'Moonwing',
    trait: 'Double moons in glow',
    digest: 3,
    growth: 1,
    pearls: 1,
    golden: false,
    cost: 140,
    width: 220,
    speed: 78,
    mouth: 0.17,
    lift: -0.025,
    beat: 2.5,
    drift: 42,
    turnTime: 0.7,
  },
]
export const initial = [3, 1, 2, 3, 1, 0, 0]
export const limit = 16
export const raidStages = [
  { hits: 4, seconds: 6 },
  { hits: 5, seconds: 5.5 },
  { hits: 6, seconds: 5 },
  { hits: 7, seconds: 5 },
  { hits: 8, seconds: 4.5 },
]
export const mealInterval = 75
export const hungryAt = 35
export const urgentAt = 12
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))
const random = (min: number, max: number) => min + Math.random() * (max - min)
export type Point = { x: number; y: number }
export type Drop = Point & { age: number }

export class Swimmer {
  phase = random(0, 6)
  rhythm = random(0, 6)
  tempo = random(0.88, 1.12)
  blinkIn = random(1, 5)
  gape = 0
  approach = 0
  bite = 0
  digestion = 0
  mealTime = mealInterval
  vy = 0
  turn = 0
  target: Point
  private wanderTime = 6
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

  swim(
    dt: number,
    width: number,
    meal: Drop | undefined,
    scale: number,
    neighbors: Swimmer[],
    predator?: Point,
  ) {
    const type = species[this.kind]
    const length = type.width * this.size * scale
    this.bite = Math.max(0, this.bite - dt)
    this.digestion = Math.max(0, this.digestion - dt)
    this.turn = Math.max(0, this.turn - dt / type.turnTime)
    this.blinkIn -= dt
    if (this.blinkIn < 0) this.blinkIn = random(2.8, 7)
    this.rhythm += dt * this.tempo * (this.kind === 3 ? 3.3 : 1.65)
    const chase = !!meal
    this.wanderTime -= dt
    if (
      this.wanderTime <= 0 ||
      Math.hypot(this.target.x - this.x, this.target.y - this.y) < 60 ||
      this.target.x < 0 ||
      this.target.x > width
    ) {
      this.wanderTime = random(5, 10)
      this.target = {
        x: random(width * 0.13, width * 0.87),
        y: random(135, 585),
      }
    }
    const goal = chase ? meal : this.target
    const clearance = length * (type.mouth + 0.16)
    if (!meal) this.approach = 0
    else if (goal.x < clearance) this.approach = -1
    else if (goal.x > width - clearance) this.approach = 1
    else this.approach ||= Math.sign(goal.x - this.x) || this.facing
    const dx = goal.x - this.x - this.approach * length * type.mouth
    const dy = goal.y - this.y + (chase ? type.lift * length : 0)
    const distance = Math.hypot(dx, dy)
    const stroke = Math.sin(this.rhythm)
    const pace =
      this.kind === 3
        ? 0.42 + 1.75 * Math.max(0, stroke) ** 2
        : 1 + 0.32 * stroke
    const speed = chase ? 180 + type.speed : type.speed * pace * this.tempo
    const gain = speed / Math.max(chase ? 40 : 85, distance)
    const ease = 1 - Math.exp(-dt * (chase ? 10 : this.kind === 3 ? 4 : 2))
    let drift = 0
    let separation = 0
    if (!chase) {
      drift = stroke * type.drift
      for (const other of neighbors) {
        if (other === this) continue
        const gapX = this.x - other.x
        const gapY = (this.y - other.y) * 1.4
        const space =
          (length + species[other.kind].width * other.size * scale) * 0.49
        const gap = Math.hypot(gapX, gapY)
        if (gap >= space) continue
        const push = (1 - gap / space) / Math.max(1, gap)
        separation += gapX * push * 105
        drift += gapY * push * 215
      }
      drift += Math.max(0, 120 - this.y) - Math.max(0, this.y - 590)
      if (predator) {
        const awayX = this.x - predator.x
        const awayY = this.y - predator.y
        const gap = Math.hypot(awayX, awayY)
        const flee = (340 * Math.max(0, 1 - gap / 420)) / Math.max(1, gap)
        separation += awayX * flee
        drift += awayY * flee
        drift += (clamp(this.y, 210, 565) - this.y) * 6
        if (this.x < 100 || this.x > width - 100)
          drift += this.y < 350 ? 160 : -160
      }
    }
    this.vx += (dx * gain + separation - this.vx) * ease
    this.vy += (dy * gain + drift - this.vy) * ease
    if (
      !this.turn &&
      (chase ? this.approach !== this.facing : this.vx * this.facing < -8)
    ) {
      this.facing *= -1
      this.turn = 1
    }
    this.x = clamp(this.x + this.vx * dt, length * 0.16, width - length * 0.16)
    this.y = clamp(this.y + this.vy * dt, 56, 710)
    this.phase +=
      dt * (type.beat * this.tempo + Math.hypot(this.vx, this.vy) * 0.022)
    this.gape = chase ? clamp(1 - distance / 95, 0, 1) : 0
    if (
      chase &&
      distance < 14 &&
      this.turn < 0.12 &&
      this.facing === this.approach
    ) {
      this.bite = 0.65
      this.digestion = type.digest
      this.mealTime = mealInterval
      this.approach = 0
      this.wanderTime = 6
      this.target = {
        x: clamp(
          this.x + this.facing * width * 0.28,
          width * 0.16,
          width * 0.84,
        ),
        y: random(110, 590),
      }
      return meal
    }
  }
}
