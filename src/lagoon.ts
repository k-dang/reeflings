// Reach scales how far a fish notices food before it gets hungry.
export const species = [
  {
    name: 'Veiltail',
    trait: 'Gold from the start',
    reach: 1,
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
    reach: 1,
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
    trait: 'Twin pearls · Feed up close',
    reach: 0.7,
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
    trait: 'Spots food twice as far away',
    reach: 2,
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
    trait: 'Glows while well fed',
    reach: 1,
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
    reach: 1,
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
export const initial = [3, 3]
export const limit = 16
export const raidStages = [
  { hits: 9, seconds: 6 },
  { hits: 14, seconds: 5.5 },
  { hits: 20, seconds: 5 },
  { hits: 26, seconds: 5 },
  { hits: 32, seconds: 4.5 },
]
export const aliens = ['Hunter', 'Armoured', 'Spitter'] as const
export type Alien = (typeof aliens)[number]
export const lasers = [
  { name: 'Basic', cost: 0, damage: 1, color: '#61edff', pitch: 740 },
  { name: 'Focused', cost: 150, damage: 2, color: '#91ff72', pitch: 880 },
  { name: 'Pulse', cost: 400, damage: 3, color: '#ffe16b', pitch: 1100 },
  { name: 'Plasma', cost: 800, damage: 4, color: '#f996ff', pitch: 1320 },
]
export const mealInterval = 75
export const fullAt = mealInterval * 0.8
export const hungryAt = mealInterval * 0.5
export const urgentAt = mealInterval * 0.2
export const pearlLimit = 24
export const juvenileInterval = 9
export const scentLimit = 8
export const wasteScent = 3
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))
const random = (min: number, max: number) => min + Math.random() * (max - min)
export type Point = { x: number; y: number }
export type Drop = Point & { age: number }
export type Pellet = Drop & { eater?: Swimmer }

function findEater(pellet: Pellet, fish: Swimmer[], food: Pellet[], scale: number) {
  let best = Infinity
  for (const f of fish) {
    if (f.mealTime >= fullAt || food.some((p) => p.eater === f)) continue
    const gap = Math.hypot(f.x - pellet.x, f.y - pellet.y)
    const type = species[f.kind]
    const reach = Math.max(65, 190 * f.size * scale) * type.reach
    if (f.mealTime > hungryAt && gap > reach) continue
    // Favour a nearby hungry fish without pulling food across the whole tank.
    const score = gap * (f.mealTime <= urgentAt ? 0.35 : f.mealTime <= hungryAt ? 0.6 : 1)
    if (score < best) {
      best = score
      pellet.eater = f
    }
  }
}

export function sinkFood(food: Pellet[], fish: Swimmer[], dt: number, scale: number) {
  let waste = 0
  for (let i = 0; i < food.length; i++) {
    const pellet = food[i]
    pellet.y += 72 * dt
    pellet.age += dt
    if (pellet.y >= 685) {
      food.splice(i--, 1)
      waste++
    } else if (!pellet.eater) findEater(pellet, fish, food, scale)
  }
  return waste
}

export class Swimmer {
  phase = random(0, 6)
  rhythm = random(0, 6)
  tempo = random(0.88, 1.12)
  blinkIn = random(1, 5)
  gape = 0
  approach = 0
  bite = 0
  mealTime = fullAt
  pearlTime = 0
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

  eat(richFood: boolean) {
    this.mealTime = Math.min(mealInterval, this.mealTime + mealInterval * 0.3)
    const growth = (richFood ? 12 : 6) * species[this.kind].growth
    this.size = Math.min(1.15, (Math.round(this.size * 100) + growth) / 100)
  }

  produce(dt: number, space: number) {
    if (this.mealTime <= hungryAt) return false
    const interval = this.size >= 1.1 ? 6 : juvenileInterval
    this.pearlTime = Math.min(interval, this.pearlTime + dt)
    if (this.pearlTime < interval || space < species[this.kind].pearls) return false
    this.pearlTime = 0
    return true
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
    const speed = chase
      ? (this.mealTime <= urgentAt ? 310 : 180) + type.speed
      : type.speed * pace * this.tempo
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
