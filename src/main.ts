import {
  Application,
  Assets,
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
const [reef, atlas, icons] = await Promise.all(
  ['lagoon', 'fish', 'icons'].map((name) =>
    Assets.load<Texture>('/' + name + '.png'),
  ),
)
atlas.source.autoGenerateMipmaps = true
icons.source.autoGenerateMipmaps = true
const textures = [
  [99, 0, 740, 446],
  [1055, 16, 537, 404],
  [201, 482, 518, 367],
  [1017, 469, 600, 385],
].map(
  ([x, y, w, h]) =>
    new Texture({ source: atlas.source, frame: new Rectangle(x, y, w, h) }),
)
const pearl = new Texture({
  source: icons.source,
  frame: new Rectangle(761, 764, 353, 352),
})
const water = app.stage.addChild(
  new MeshPlane({ texture: reef, verticesX: 65, verticesY: 41 }),
)
const dust = app.stage.addChild(new Graphics())
const effects = new Graphics()
const food: (Drop & { eater: Swimmer })[] = []
const pearls: (Drop & { sprite: Sprite })[] = []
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

const school: { fish: Swimmer; mesh: MeshPlane }[] = []
function addFish(kind: number, x: number, y: number, size = 1, dir = 1) {
  const mesh = app.stage.addChild(
    new MeshPlane({ texture: textures[kind], verticesX: 18, verticesY: 9 }),
  )
  mesh.pivot.set(
    mesh.texture.width * (1 - species[kind].mouth),
    mesh.texture.height * 0.5,
  )
  school.push({ fish: new Swimmer(kind, x, y, size, dir), mesh })
}
function dropPearl(x: number, y: number) {
  if (pearls.length >= 24) return
  const sprite = app.stage.addChild(new Sprite(pearl))
  sprite.anchor.set(0.5)
  pearls.push({ x: clamp(x, width * 0.13, width * 0.87), y, age: 0, sprite })
}

let coins = 0
let light = ''
let kinds = initial
try {
  const saved = JSON.parse(localStorage.getItem('lagoon-v1') || 'null')
  if (saved) ({ coins, light, kinds } = saved)
} catch {
  hint('Playing without saved progress')
}
function save() {
  balance.textContent = String(coins)
  try {
    localStorage.setItem(
      'lagoon-v1',
      JSON.stringify({ coins, light, kinds: school.map((s) => s.fish.kind) }),
    )
  } catch {
    hint('Progress stays in this tab')
  }
}
balance.textContent = String(coins)
$('#lighting').className = light
const starts = [
  [0.25, 178, 1, 1],
  [0.81, 212, 1, -1],
  [0.19, 344, 1, 1],
  [0.76, 401, 1, -1],
  [0.31, 502, 1, 1],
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
  addFish(kind, width * x, y, size, dir)
})
dropPearl(620, 635)
dropPearl(878, 650)
app.stage.addChild(effects)

function layout() {
  const next = (900 * app.screen.width) / app.screen.height
  const ratio = next / width
  for (const { fish } of school) {
    fish.x *= ratio
    fish.target.x *= ratio
  }
  for (const p of [...food, ...pearls, ...ripples]) p.x *= ratio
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

function renderFish(f: Swimmer, mesh: MeshPlane) {
  const type = species[f.kind]
  const { width: w, height: h } = mesh.texture
  const { positions, uvs } = mesh.geometry
  for (let i = 0; i < positions.length; i += 2) {
    const u = uvs[i],
      v = uvs[i + 1],
      tail = (1 - u) ** 2
    const wave = Math.sin(f.phase + u * 6)
    positions[i] = w * (u + 0.052 * tail * wave)
    positions[i + 1] =
      h *
      (v + tail * (0.105 * Math.cos(f.phase + u * 6) + 0.14 * (v - 0.5) * wave))
  }
  mesh.geometry.getBuffer('aPosition').update()
  const size = (type.width * f.size * scale) / w
  const turn = Math.cos((f.turn * Math.PI) / 0.36)
  mesh.scale.set(
    size * f.facing * turn,
    size *
      (1 +
        0.14 * Math.sin((f.bite * Math.PI) / 0.65) +
        0.012 * Math.cos(f.phase)),
  )
  mesh.position.set(f.x, f.y + 4 * Math.sin(f.phase * 0.65))
  mesh.rotation = f.facing * clamp(f.vy * 0.002, -0.38, 0.38)
}

app.ticker.add((ticker) => {
  if (stopped) return
  const dt = Math.min(ticker.deltaMS / 1000, 0.05)
  time += dt
  animateWater()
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
  for (const { fish, mesh } of school) {
    const meal = food.find((p) => p.eater === fish)
    const eaten = fish.swim(dt, width, meal, scale)
    if (eaten && meal) {
      food.splice(food.indexOf(meal), 1)
      dropPearl(fish.x, fish.y + 25)
      tone(425)
      ripples.push({ ...eaten, age: 0 })
    }
    renderFish(fish, mesh)
  }
  for (const [i, p] of pearls.entries()) {
    p.age += dt
    p.y = Math.min(640 + 20 * Math.sin(p.x), p.y + dt * 98)
    p.sprite.position.set(p.x, p.y + 4 * Math.sin(time * 2 + i))
    const radius = width < 650 ? 23 : 19
    p.sprite.setSize(radius * 2)
    const glint = 7 + Math.sin(time * 3 + i) * 6
    effects
      .star(p.x - radius * 0.57, p.sprite.y - radius, 4, glint, glint * 0.2)
      .fill(0xfffbc3)
  }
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
function togglePause() {
  stopped = !stopped
  menu()
  pause.classList.toggle('play', stopped)
  pause.setAttribute('aria-label', stopped ? 'Resume' : 'Pause')
  $('nav').inert = stopped
  clearTimeout(timer)
  notice.textContent = 'Paused · Tap ▶ to resume'
  notice.hidden = !stopped
  if (stopped) app.stop()
  else app.start()
}
pause.onclick = togglePause
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') panel.hidden ? togglePause() : menu()
})
document.querySelectorAll<HTMLButtonElement>('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      menu(b.getAttribute('aria-pressed') === 'true' ? 'feed' : b.id)
      if (b.id === 'feed') hint('Tap the water to drop food')
    }),
)
canvas.onpointerdown = (e) => {
  if (stopped || e.button !== 0) return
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
    const [p] = pearls.splice(index, 1)
    p.sprite.destroy()
    coins += 10
    save()
    tone(880)
    balance.animate(
      [{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }],
      250,
    )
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
hint('Tap the water to feed · Collect glowing pearls')
