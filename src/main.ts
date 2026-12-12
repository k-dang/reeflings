import { FishView, fishTextures } from './fish-view'
import { corals, createCorals, KelpWave } from './reef'
import {
  Application,
  Assets,
  Container,
  Graphics,
  MeshPlane,
  Rectangle,
  Sprite,
  Texture,
} from 'pixi.js'
import { Swimmer, clamp, initial, limit, species, type Drop } from './lagoon'

const canvas = document.querySelector('canvas')!
const app = new Application()
await app.init({
  canvas,
  resizeTo: window,
  resolution: Math.min(devicePixelRatio, 2),
  antialias: true,
  preference: 'webgl',
})
const [reef, atlas, icons, turns, plants] = await Promise.all(
  ['lagoon', 'fish', 'icons', 'turns', 'reef'].map((name) =>
    Assets.load<Texture>('/' + name + '.png'),
  ),
)
atlas.source.autoGenerateMipmaps = true
icons.source.autoGenerateMipmaps = true
turns.source.autoGenerateMipmaps = true
plants.source.autoGenerateMipmaps = true
const textures = fishTextures(atlas, turns)
const pearl = new Texture({
  source: icons.source,
  frame: new Rectangle(761, 764, 353, 352),
})
const water = app.stage.addChild(
  new MeshPlane({ texture: reef, verticesX: 65, verticesY: 41 }),
)
const dust = app.stage.addChild(new Graphics())
const garden = app.stage.addChild(createCorals(plants))
const effects = new Graphics()
const food: (Drop & { eater: Swimmer })[] = []
const pearls: (Drop & { sprite: Sprite; value: number })[] = []
const ripples: Drop[] = []
const bubbles = Array.from({ length: 45 }, () => ({
  x: Math.random(),
  y: Math.random() * 900,
  r: 2 + Math.random() ** 2 * 8,
}))
const motes = Array.from({ length: 125 }, () => ({
  x: Math.random(),
  y: Math.random() * 900,
}))
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!
const panel = $('section')
const pause = $('#pause')
const notice = $('aside')
const balance = $('output span')
const goal = $('#goal') as HTMLButtonElement
const victory = document.querySelector('dialog')!
let timer: number
function hint(message: string) {
  notice.textContent = message
  notice.hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => (notice.hidden = true), 3600)
}

let width = 1600,
  scale = 1,
  time = 0,
  stopped = false
let audio: AudioContext | undefined
function tone(hz: number) {
  if (!audio) return
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime
  osc.frequency.setValueAtTime(hz, now)
  osc.frequency.exponentialRampToValueAtTime(hz * 1.55, now + 0.105)
  gain.gain.setValueAtTime(0.045, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now + 0.3)
}

const fishLayer = app.stage.addChild(new Container<FishView>())
const school = fishLayer.children
const mealBubbles: Drop[] = []
function addFish(kind: number, x: number, y: number, size = 1, dir = 1) {
  const fish = new Swimmer(kind, x, y, size, dir)
  fishLayer.addChild(new FishView(fish, textures[kind]))
}
function dropPearl(x: number, y: number, value = 10) {
  if (pearls.length >= 24) return
  const sprite = app.stage.addChild(new Sprite(pearl))
  sprite.anchor.set(0.5)
  if (value === 20) sprite.tint = 0xffce59
  pearls.push({
    x: clamp(x, width * 0.13, width * 0.87),
    y,
    age: 0,
    sprite,
    value,
  })
}

let coins = 0
let light = ''
let kinds = initial
let sizes: number[] = []
let loose: { x: number; y: number; value: number }[] = [
  { x: 620 / 1600, y: 635, value: 10 },
  { x: 878 / 1600, y: 650, value: 10 },
]
let restored = 0,
  pending = false,
  richFood = false,
  net = false
let wave: KelpWave | undefined
let plantedAt = -10
let activeMenu = 'feed'
try {
  const saved = JSON.parse(localStorage.getItem('lagoon-v1') || 'null')
  if (saved) {
    if (saved.loose) loose = saved.loose
    ;({
      coins,
      light,
      kinds,
      sizes = [],
      restored = 0,
      pending = false,
      richFood = false,
      net = false,
    } = saved)
  }
} catch {
  hint('Playing without saved progress')
}
function refreshGoal() {
  balance.textContent = String(coins)
  const next = corals[restored]
  goal.textContent = wave
    ? 'Clear the kelp!'
    : pending
      ? 'Retry kelp wave'
      : next
        ? `Reef ${restored}/3 · ${next.cost} ◈`
        : 'Reef restored ✓'
  goal.classList.toggle('ready', !!next && (pending || coins >= next.cost))
  goal.disabled = stopped || !!wave
}
function save() {
  refreshGoal()
  try {
    localStorage.setItem(
      'lagoon-v1',
      JSON.stringify({
        coins,
        light,
        kinds: school.map((s) => s.fish.kind),
        sizes: school.map((s) => s.fish.size),
        restored,
        pending,
        richFood,
        net,
        loose: pearls.map((p) => ({ x: p.x / width, y: p.y, value: p.value })),
      }),
    )
  } catch {
    hint('Progress stays in this tab')
  }
}
refreshGoal()
$('#lighting').className = light
const starts = [
  [0.25, 178, 0.9, 1],
  [0.81, 212, 0.95, -1],
  [0.19, 344, 0.9, 1],
  [0.76, 401, 0.95, -1],
  [0.31, 502, 0.9, 1],
  [0.64, 279, 0.38, -1],
  [0.51, 242, 1, 1],
]
kinds.forEach((kind, i) => {
  const [x, y, size, dir] = starts[i] ?? [
    Math.random() * 0.65 + 0.17,
    150 + Math.random() * 380,
    0.8,
    1,
  ]
  addFish(kind, width * x, y, sizes[i] ?? size, dir)
})
for (const p of loose) dropPearl(p.x * width, p.y, p.value)
app.stage.addChild(effects)

function collect(index: number) {
  const [p] = pearls.splice(index, 1)
  const reward = document.createElement('span')
  reward.className = 'reward'
  reward.textContent = '+' + p.value
  reward.style.left = p.x * app.stage.scale.x + 'px'
  reward.style.top = p.y * app.stage.scale.y + 'px'
  document.body.append(reward)
  reward.animate(
    [
      { transform: 'translate(-50%,-50%)' },
      { transform: 'translate(-50%,-350%)', opacity: 0 },
    ],
    { duration: 850, easing: 'ease-out' },
  ).onfinish = () => reward.remove()
  p.sprite.destroy()
  coins += p.value
  save()
  if (activeMenu !== 'feed') menu(activeMenu)
  tone(p.value === 20 ? 1120 : 880)
  balance.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 250)
}

function startWave() {
  const next = corals[restored]
  if (!next || wave || (!pending && coins < next.cost)) return
  if (!pending) coins -= next.cost
  pending = true
  menu()
  $('nav').inert = true
  hint('Tap every green kelp ball before it reaches the sand')
  wave = new KelpWave(restored, () => {
    wave = undefined
    $('nav').inert = false
    pending = false
    restored++
    plantedAt = time
    save()
    tone(720)
    hint(next.name + ' planted!')
    if (restored === corals.length) victory.showModal()
  })
  save()
}
goal.onclick = () =>
  pending ? startWave() : menu(activeMenu === 'reef' ? 'feed' : 'reef')

function layout() {
  const next = (900 * app.screen.width) / app.screen.height
  const ratio = next / width
  for (const { fish } of school) {
    fish.x *= ratio
    fish.target.x *= ratio
  }
  for (const p of [...food, ...pearls, ...ripples, ...mealBubbles]) p.x *= ratio
  width = next
  scale = clamp(Math.sqrt(width / 1450), 0.52, 1.1)
  app.stage.scale.set(app.screen.height / 900)
  water.scale.set(Math.max(width / reef.width, 900 / reef.height) * 1.02)
  water.position.set((width - water.width) / 2, (900 - water.height) / 2)
}
layout()
app.renderer.on('resize', layout)

function animateWater() {
  const { positions, uvs } = water.geometry
  for (let i = 0; i < positions.length; i += 2) {
    const u = uvs[i],
      v = uvs[i + 1]
    const sway = Math.pow(Math.abs(u * 2 - 1), 5)
    positions[i] =
      u * reef.width +
      9 * sway * Math.sin(time + v * 11) +
      3 * Math.cos(u * 25 + time * 1.5 + v * 17)
    positions[i + 1] =
      v * reef.height +
      (1 + 4 * Math.pow(1 - v, 8) + 2 * v * v) *
        Math.sin(time * 1.35 + u * 42 + v * 21)
  }
  water.geometry.getBuffer('aPosition').update()
  dust.clear()
  for (const [i, p] of motes.entries()) {
    dust
      .circle(
        p.x * width + 13 * Math.cos(i + time * 0.4),
        (p.y + 900 - ((time * (3 + (i % 5))) % 900)) % 900,
        1 + (i % 3) * 0.45,
      )
      .fill({ color: 0xfffede, alpha: 0.18 + 0.14 * Math.sin(i + time) })
  }
}

app.ticker.add((ticker) => {
  if (stopped) return
  const dt = Math.min(ticker.deltaMS / 1000, 0.05)
  time += dt
  animateWater()
  if (wave && !wave.update(dt)) {
    wave = undefined
    $('nav').inert = false
    refreshGoal()
    hint('Kelp reached the sand · Tap Retry for a free attempt')
  }
  for (const [i, sprite] of garden.children.entries()) {
    sprite.visible = i < restored
    if (!sprite.visible) continue
    const coral = corals[i]
    sprite.position.set(width * coral.x, coral.y)
    const size =
      (i === 2 ? 155 : 220) *
      scale *
      (i === restored - 1 ? Math.min(1, (time - plantedAt) * 1.5) : 1)
    sprite.setSize(size)
    sprite.skew.x = 0.025 * Math.sin(time + i)
  }
  effects.clear()
  for (const p of food) {
    p.y = Math.min(615, p.y + 46 * dt)
    p.age += dt
    effects
      .circle(p.x, p.y, 10)
      .fill(0x802702)
      .stroke({ color: 0xffdc74, width: 1.5 })
      .circle(p.x - 2, p.y - 2, 6)
      .fill(0xf65b16)
      .circle(p.x - 4, p.y - 4, 2)
      .fill(0xffefa6)
  }
  while (food[0]?.age > 16) food.shift()
  const neighbors = school.map((view) => view.fish)
  for (const view of school) {
    const fish = view.fish
    const meal = food.find((p) => p.eater === fish)
    const eaten = fish.swim(dt, width, meal, scale, neighbors)
    if (eaten && meal) {
      food.splice(food.indexOf(meal), 1)
      const mature = fish.size >= 1.1
      fish.size = Math.min(
        1.15,
        (Math.round(fish.size * 100) + (richFood ? 10 : 5)) / 100,
      )
      if (!mature && fish.size >= 1.1 && !wave)
        hint(species[fish.kind].name + ' matured · Golden pearls are worth 20')
      dropPearl(fish.x, fish.y + 25, fish.size >= 1.1 ? 20 : 10)
      save()
      tone(425)
      mealBubbles.push({ x: eaten.x, y: eaten.y, age: 0 })
    }
    view.animate(scale)
  }
  if (net && pearls[0]?.age >= 3) collect(0)
  for (const [i, p] of pearls.entries()) {
    p.age += dt
    p.y = Math.min(640 + 20 * Math.sin(p.x), p.y + dt * 98)
    p.sprite.position.set(p.x, p.y + 4 * Math.sin(time * 2 + i))
    const radius = (width < 650 ? 23 : 19) * (p.value === 20 ? 1.18 : 1)
    p.sprite.setSize(radius * 2)
    const glint = 7 + Math.sin(time * 3 + i) * 6
    effects
      .star(p.x - radius * 0.57, p.sprite.y - radius, 4, glint, glint * 0.2)
      .fill(0xfffbc3)
  }
  for (const p of mealBubbles) {
    p.age += dt
    for (let n = 0; n < 5; n++) {
      const age = p.age - n * 0.045
      if (age < 0 || age > 1) continue
      const x = p.x + Math.sin(n * 5 + age * 4) * age * 33,
        y = p.y - age * (68 + n * 13)
      const r = (3 + n) * Math.sin(Math.PI * age) ** 0.5
      effects
        .circle(x, y, r)
        .stroke({ width: 1.5, color: 0xd4ffff, alpha: 1 - age })
        .circle(x - r * 0.26, y - r * 0.4, r * 0.28)
        .fill({ color: 0xffffff, alpha: 1 - age })
    }
  }
  while (mealBubbles[0]?.age > 1.2) mealBubbles.shift()
  for (const p of ripples) {
    p.age += dt
    effects
      .circle(p.x, p.y, p.age * 110)
      .stroke({ width: 2, color: 0xffffff, alpha: Math.max(0, 0.7 - p.age) })
  }
  while (ripples[0]?.age > 0.7) ripples.shift()
  for (const [i, b] of bubbles.entries()) {
    b.y -= dt * (23 + b.r * 4)
    if (b.y < 0) b.y = 850
    const x = b.x * width + 12 * Math.sin(time * 1.4 + i)
    effects
      .circle(x, b.y, b.r)
      .stroke({ width: 1.25, color: 0xb9faff, alpha: 0.55 })
      .circle(x - b.r * 0.35, b.y - b.r * 0.55, b.r * 0.21)
      .fill({ color: 0xffffff, alpha: 0.9 })
  }
})

function menu(id = 'feed') {
  activeMenu = id
  panel.hidden = id === 'feed'
  panel.replaceChildren()
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.id === id)))
  if (id === 'fish') {
    panel.append(
      school.length >= limit
        ? 'Lagoon full'
        : 'Add a fish · ' + coins + ' pearls',
      document.createElement('br'),
    )
    species.forEach((s, i) => {
      const button = document.createElement('button')
      button.innerHTML =
        '<i></i>' + s.name + '<small>' + s.cost + ' pearls</small>'
      button.querySelector('i')!.style.backgroundPosition =
        (i % 2) * 100 + '% ' + Math.floor(i / 2) * 100 + '%'
      button.disabled = coins < s.cost || school.length >= limit
      button.onclick = () => {
        coins -= s.cost
        addFish(i, width * 0.5, 400, 0.8)
        save()
        menu()
        tone(650)
        hint(s.name + ' joined your lagoon')
      }
      panel.append(button)
    })
  }
  if (id === 'reef') {
    const next = corals[restored]
    if (next) {
      const plant = document.createElement('button')
      plant.className = 'plant'
      plant.innerHTML = `<i style="background-position:${(restored % 2) * 100}% ${Math.floor(restored / 2) * 100}%"></i><span>${pending ? 'Retry' : 'Plant'} ${next.name}<small>${pending ? 'Free retry' : next.cost + ' pearls'} · Clear the kelp</small></span>`
      plant.disabled = !pending && coins < next.cost
      plant.onclick = startWave
      panel.append(plant)
    } else panel.append('Reef restored ✓')
    const upgrades = document.createElement('div')
    for (const [i, name] of ['Rich food', 'Pearl net'].entries()) {
      const owned = i === 0 ? richFood : net
      const cost = i === 0 ? 40 : 80
      const button = document.createElement('button')
      button.className = 'upgrade'
      button.innerHTML = `${name}<small>${i === 0 ? 'Double growth' : 'Collect after 3s'}<br>${owned ? 'Equipped' : cost + ' pearls'}</small>`
      button.disabled = owned || coins < cost
      button.onclick = () => {
        coins -= cost
        if (i === 0) richFood = true
        else net = true
        save()
        tone(650)
        menu('reef')
      }
      upgrades.append(button)
    }
    panel.append(upgrades)
    panel.append('Reef lighting', document.createElement('br'))
    for (const name of ['Daylight', 'Sunset', 'Moonlight']) {
      const button = document.createElement('button')
      button.textContent = name
      const value = name === 'Daylight' ? '' : name.toLowerCase()
      button.setAttribute('aria-pressed', String(light === value))
      button.onclick = () => {
        light = value
        $('#lighting').className = light
        save()
        menu()
      }
      panel.append(button)
    }
  }
}
let resetMeter: (() => void) | undefined
function togglePause() {
  stopped = !stopped
  refreshGoal()
  $('#wave').inert = stopped
  resetMeter?.()
  menu()
  pause.classList.toggle('play', stopped)
  pause.setAttribute('aria-label', stopped ? 'Resume' : 'Pause')
  $('nav').inert = stopped || !!wave
  clearTimeout(timer)
  notice.textContent = 'Paused · Tap ▶ to resume'
  notice.hidden = !stopped
  if (stopped) app.stop()
  else app.start()
}
pause.onclick = togglePause
if (import.meta.env.DEV) {
  const meter = document.createElement('div')
  meter.style.cssText = `
    position: fixed; top: max(11vh, 76px); left: var(--edge);
    pointer-events: none; white-space: nowrap;
    font: 12px/1.5 monospace; padding: 3px 7px; border-radius: 6px;
    background: #032533cc; color: white;
  `
  document.body.append(meter)
  let elapsed = 0
  let frames = 0
  let skipFrame = true
  resetMeter = () => {
    skipFrame = true
    elapsed = frames = 0
    meter.textContent = stopped ? 'Paused' : '… FPS'
  }
  resetMeter()
  document.addEventListener('visibilitychange', resetMeter)
  document.addEventListener('keydown', (event) => {
    if (
      event.key.toLowerCase() === 'f' &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      meter.hidden = !meter.hidden
    }
  })
  app.ticker.add(({ elapsedMS }) => {
    if (document.hidden) return
    if (skipFrame) {
      skipFrame = false
      return
    }
    elapsed += elapsedMS
    frames++
    if (elapsed >= 1000) {
      meter.textContent = `${Math.round((1000 * frames) / elapsed)} FPS · ${(elapsed / frames).toFixed(1)} ms`
      elapsed = frames = 0
    }
  })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !victory.open) panel.hidden ? togglePause() : menu()
})
document.querySelectorAll<HTMLButtonElement>('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      menu(b.getAttribute('aria-pressed') === 'true' ? 'feed' : b.id)
      if (b.id === 'feed') hint('Tap the water to drop food')
    }),
)
canvas.onpointerdown = (e) => {
  if (stopped || wave || e.button !== 0) return
  if (!panel.hidden) {
    menu()
    return
  }
  notice.hidden = true
  audio ??= new AudioContext()
  const x = e.clientX / app.stage.scale.x,
    y = e.clientY / app.stage.scale.y
  const index = pearls.findIndex(
    (p) => Math.hypot(p.x - x, p.y - y) < Math.max(36, 24 / app.stage.scale.x),
  )
  if (index >= 0) {
    collect(index)
  } else if (food.length < 8) {
    const distance = (f: Swimmer) => Math.hypot(f.x - x, f.y - y)
    const eater = school
      .map((s) => s.fish)
      .filter((f) => !food.some((p) => p.eater === f))
      .sort((a, b) => distance(a) - distance(b))[0]
    if (!eater) return
    food.push({
      x: clamp(x, 50 * scale, width - 50 * scale),
      y: clamp(y, 60, 615),
      age: 0,
      eater,
    })
    tone(220)
  }
  ripples.push({ x, y, age: 0 })
}
hint(
  pending
    ? 'Tap Retry to clear the kelp'
    : restored === 3
      ? 'Welcome back to your restored reef'
      : 'Feed fish · Collect pearls · Plant three corals in Reef',
)
