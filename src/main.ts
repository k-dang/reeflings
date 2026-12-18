import { Raid } from './raid'
import { manageSave, parseSave, type Lesson } from './saves'
import { foodPellet, scenery } from './scenery'
import { mix, options, score, tone, unlockAudio } from './audio'
import { FishView, fishTextures } from './fish-view'
import { corals, createCorals, Wave, tides } from './reef'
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
import {
  Swimmer, aliens, clamp, fullAt, hungryAt, initial, lasers, limit, pearlLimit,
  raidStages, scentLimit, sinkFood, species, urgentAt, wasteScent,
  type Alien, type Drop, type Pellet,
} from './lagoon'

const canvas = document.querySelector('canvas')!
const app = new Application()
await app.init({
  canvas,
  resizeTo: window,
  resolution: Math.min(
    devicePixelRatio,
    2,
    Math.max(1, Math.sqrt(2304000 / (innerWidth * innerHeight))),
  ),
  antialias: false,
  preference: 'webgl',
})
const [reef, atlas, icons, turns, plants, moon, friends, kelp, alien] =
  await Promise.all(
    [
      'lagoon',
      'fish',
      'icons',
      'turns',
      'reef',
      'moonfish',
      'friends',
      'kelp',
      'alien',
    ].map((name) => Assets.load<Texture>('/' + name + '.webp')),
  )
atlas.source.autoGenerateMipmaps = true
alien.source.autoGenerateMipmaps = true
icons.source.autoGenerateMipmaps = true
turns.source.autoGenerateMipmaps = true
plants.source.autoGenerateMipmaps = true
moon.source.autoGenerateMipmaps = friends.source.autoGenerateMipmaps = true
const textures = fishTextures(atlas, turns, moon)
const pellet = foodPellet(icons)
const pearl = new Texture({
  source: icons.source,
  frame: new Rectangle(761, 764, 353, 352),
})
const water = app.stage.addChild(
  new MeshPlane({ texture: reef, verticesX: 49, verticesY: 31 }),
)
kelp.source.autoGenerateMipmaps = true
const backdrop = scenery(app.stage, kelp)
const dust = app.stage.addChild(new Graphics())
const garden = app.stage.addChild(createCorals(plants))
const companions = [0, 1].map((i) => {
  const size = friends.width / 2
  const sprite = app.stage.addChild(
    new Sprite(
      new Texture({
        source: friends.source,
        frame: new Rectangle(i * size, 0, size, size),
      }),
    ),
  )
  sprite.anchor.set(0.5)
  return sprite
})
const effects = new Graphics()
const food: Pellet[] = []
const pearls: (Drop & { sprite: Sprite; value: number })[] = []
const ripples: Drop[] = []
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!
const panel = $('#reef-panel')
const reefContents = $('#reef-panel > div')
const header = $('header')
const pause = $('#pause')
const notice = $('aside')
const cue = $('#cue')
const reefButton = $('#reef') as HTMLButtonElement
const reefLabel = $('#reef span')
const reefPrice = $('#reef .price')
const balance = $('output span')
const goal = $('#goal') as HTMLButtonElement
const victory = document.querySelector<HTMLDialogElement>('#victory')!
const home = $('#home')
const play = document.querySelector<HTMLButtonElement>('#play')!
let opening = true,
  returning = false,
  corrupt = false
let learned = new Set<Lesson>()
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
const settings = document.querySelector<HTMLDialogElement>('#settings')!
document.addEventListener(
  'pointerdown',
  () => {
    unlockAudio()
    document.body.classList.remove('keyboard')
  },
  { capture: true },
)
document.addEventListener('keydown', unlockAudio, { capture: true })
document.addEventListener('visibilitychange', () => mix(stopped))
const fishLayer = app.stage.addChild(new Container<FishView>())
const school = fishLayer.children
const mealBubbles: Drop[] = []
function addFish(kind: number, x: number, y: number, size = 1, dir = 1) {
  const fish = new Swimmer(kind, x, y, size, dir)
  fishLayer.addChild(new FishView(fish, textures[kind]))
  return fish
}
function dropPearl(x: number, y: number, value = 10) {
  if (pearls.length >= pearlLimit) return
  const sprite = app.stage.addChild(new Sprite(pearl))
  sprite.anchor.set(0.5)
  if (value === 20) sprite.tint = 0xffce59
  if (value >= 30) sprite.tint = 0x55fbff
  pearls.push({
    x: clamp(x, width * 0.13, width * 0.87),
    y,
    age: 0,
    sprite,
    value,
  })
}

let checkpointIn = 5
let coins = 0
let light = ''
let kinds = initial
let sizes: number[] = []
let mealTimes: number[] = []
let pearlTimes: number[] = []
let loose: { x: number; y: number; value: number }[] = []
let restored = 0,
  pending = false,
  richFood = false,
  net = false
let wave: Wave | Raid | undefined
let savedRaidHits = 0
let raidKind: Alien = 'Hunter'
let laser = 0
const scent = document.querySelector<HTMLMeterElement>('#scent')!
scent.max = scentLimit
let grotto = false,
  tide = 0,
  moonPearls = 0,
  companion = 0
let plantedAt = -10
try {
  const raw = localStorage.getItem('lagoon-v1')
  const saved = raw ? parseSave(raw) : null
  returning = !!saved
  if (saved) {
    learned = new Set(saved.learned)
    scent.value = saved.scent
    scent.classList.toggle('danger', scent.value >= scentLimit - wasteScent)
    if (saved.options) Object.assign(options, saved.options)
    ;({
      coins,
      light,
      kinds,
      loose = [],
      sizes = [],
      mealTimes = [],
      pearlTimes,
      restored = 0,
      pending = false,
      richFood = false,
      net = false,
      grotto = false,
      raidHits: savedRaidHits = 0,
      raidKind,
      laser,
      tide = 0,
      moonPearls = 0,
      companion = 0,
    } = saved)
  }
} catch {
  corrupt = true
}
const tideReady = () => tide < tides.length && moonPearls >= tides[tide]
const shop = $('#shop')
const fishOffers = $('#fish-offers')
const laserButton = $('#laser') as HTMLButtonElement
const laserIcon = $('#laser i')
const laserPrice = $('#laser .price')
const schoolButton = $('#school') as HTMLButtonElement
const schoolPanel = $('#school-panel')
function fishIcon(kind: number) {
  const icon = document.createElement('i')
  const { frame, source } = textures[kind].side
  icon.style.backgroundImage = kind < 4 ? 'url(/fish.webp)' : 'url(/moonfish.webp)'
  icon.style.aspectRatio = String(frame.width / frame.height)
  icon.style.backgroundSize =
    (100 * source.width) / frame.width + '% ' + (100 * source.height) / frame.height + '%'
  icon.style.backgroundPosition =
    (100 * frame.x) / (source.width - frame.width) + '% ' +
    (100 * frame.y) / (source.height - frame.height) + '%'
  return icon
}
for (const dialog of document.querySelectorAll('#settings, #guide')) {
  const shoal = document.createElement('div')
  shoal.className = 'shoal'
  shoal.ariaHidden = 'true'
  shoal.append(fishIcon(0), fishIcon(1))
  dialog.prepend(shoal)
}
const offers = species.map(({ name, cost, trait }, kind) => {
  const button = document.createElement('button')
  button.setAttribute('aria-label', 'Buy ' + name + ' for ' + cost + ' pearls · ' + trait)
  const price = document.createElement('span')
  price.className = 'price'
  price.textContent = String(cost)
  button.append(fishIcon(kind), price)
  button.onclick = () => {
    coins -= cost
    addFish(kind, width * 0.5, 400, 0.8)
    showReef(false)
    save()
    tone(650)
    hint(name + ' joined your lagoon')
  }
  fishOffers.append(button)
  return button
})

laserButton.onclick = () => {
  const upgrade = lasers[laser + 1]
  if (!upgrade || coins < upgrade.cost) return
  coins -= upgrade.cost
  laser++
  showReef(false)
  showSchool(false)
  save()
  tone(650)
  hint(upgrade.name + ' laser equipped · ' + upgrade.damage + ' damage per shot')
}

function refreshGoal() {
  shop.hidden = !!wave
  const capacity =
    limit + Number(school.some((v) => v.fish.kind === 4)) + Number(tide > 0)
  const full = school.length >= capacity
  offers.forEach((button, kind) => {
    button.hidden = kind >= 4 && !school.some((v) => v.fish.kind === kind)
    button.disabled = full || coins < species[kind].cost
    button.title = full ? 'Lagoon full' : button.getAttribute('aria-label')!
  })
  fishOffers.classList.toggle('full', full)
  const current = lasers[laser]
  const upgrade = lasers[laser + 1]
  laserButton.disabled = !upgrade || coins < upgrade.cost
  laserButton.classList.toggle('max', !upgrade)
  laserButton.title = upgrade
    ? `Upgrade to ${upgrade.name} laser for ${upgrade.cost} pearls · ${current.damage} → ${upgrade.damage} damage per shot`
    : `${current.name} laser equipped · ${current.damage} damage per shot · Max level`
  laserButton.setAttribute('aria-label', laserButton.title)
  laserIcon.style.backgroundPositionX = Math.min(laser, lasers.length - 2) * 50 + '%'
  laserPrice.textContent = upgrade ? String(upgrade.cost) : 'MAX'
  schoolButton.hidden = !!wave
  schoolButton.disabled = stopped
  balance.textContent = String(coins)
  const next = corals[restored]
  reefButton.classList.toggle(
    'glow',
    !learned.has('reef') && !wave && !stopped && coins >= corals[0].cost,
  )
  const separateAction = grotto ? tideReady() : pending || !next
  reefButton.hidden = !!wave
  reefButton.disabled = stopped
  goal.hidden = !wave && !separateAction
  reefLabel.textContent = 'Reef'
  reefPrice.textContent = ''
  if (wave instanceof Raid) {
    goal.textContent = wave.kind + ' · ' + wave.hits + ' HP'
    const weapon = document.createElement('small')
    weapon.textContent = wave.laser.name + ' laser · ' + wave.laser.damage + ' dmg'
    goal.append(weapon)
  } else if (wave) goal.textContent = grotto ? 'Tap blue only' : 'Clear the kelp!'
  else if (grotto) {
    if (tide === tides.length) reefLabel.textContent = 'Grotto saved ✓'
    else if (tideReady()) goal.textContent = 'Start tide ' + (tide + 1)
    else
      reefLabel.textContent =
        '☾ ' + moonPearls + '/' + tides[tide] + ' · Tide ' + (tide + 1)
  } else if (pending) goal.textContent = 'Retry kelp wave'
  else if (next) {
    reefLabel.textContent = 'Reef ' + restored + '/3'
    reefPrice.textContent = String(next.cost)
  } else goal.textContent = 'Moonlit Grotto ›'
  reefButton.classList.toggle(
    'ready',
    goal.hidden && !!next && coins >= next.cost,
  )
  goal.classList.toggle('ready', !wave && separateAction)
  goal.disabled = stopped || !!wave
}
function save() {
  checkpointIn = 5
  refreshGoal()
  if ((opening && !returning) || corrupt) return
  try {
    localStorage.setItem(
      'lagoon-v1',
      JSON.stringify({
        version: 1,
        learned: [...learned],
        coins,
        light,
        kinds: school.map((s) => s.fish.kind),
        sizes: school.map((s) => s.fish.size),
        mealTimes: school.map((s) => s.fish.mealTime),
        pearlTimes: school.map((s) => s.fish.pearlTime),
        scent: scent.value,
        restored,
        pending,
        richFood,
        net,
        grotto,
        raidHits: wave instanceof Raid ? wave.hits : savedRaidHits,
        raidKind,
        laser,
        tide,
        moonPearls,
        companion,
        options,
        loose: pearls.map((p) => ({ x: p.x / width, y: p.y, value: p.value })),
      }),
    )
  } catch {
    hint('Progress stays in this tab')
  }
}
if (grotto) {
  try {
    water.texture = await Assets.load<Texture>('/grotto.webp')
  } catch {
    grotto = false
  }
}
$('#lighting').className = light
const starts = [
  [0.3, 265, 1],
  [0.7, 410, -1],
]
kinds.forEach((kind, i) => {
  const [x, y, dir] = starts[i] ?? [
    Math.random() * 0.65 + 0.17,
    150 + Math.random() * 380,
    1,
  ]
  const fish = addFish(kind, width * x, y, sizes[i] ?? 0.8, dir)
  fish.mealTime = mealTimes[i] ?? fullAt - (30 * (i + 1)) / kinds.length
  fish.pearlTime = pearlTimes[i] ?? (4 * i) / kinds.length
})
for (const p of loose) dropPearl(p.x * width, p.y, p.value)
const shadow = app.stage.addChild(new Graphics())
const invader = app.stage.addChild(
  new MeshPlane({ texture: alien, verticesX: 25, verticesY: 25 }),
)
invader.pivot.set(alien.width / 2, alien.height / 2)
invader.visible = false
app.stage.addChild(effects)
refreshGoal()

function collect(index: number) {
  const [p] = pearls.splice(index, 1)
  const reward = document.createElement('span')
  reward.className = 'reward'
  const value = p.value + (restored > 0 && companion === 0 ? 5 : 0)
  reward.textContent = '+' + value + (p.value >= 30 && grotto ? ' ☾' : '')
  reward.style.left = p.x * app.stage.scale.x + 'px'
  reward.style.top = p.y * app.stage.scale.y + 'px'
  document.body.append(reward)
  reward.animate(
    [
      { transform: 'translate(-50%,-50%)' },
      {
        transform: options.reduced
          ? 'translate(-50%,-50%)'
          : 'translate(-50%,-350%)',
        opacity: 0,
      },
    ],
    { duration: 850, easing: 'ease-out' },
  ).onfinish = () => reward.remove()
  p.sprite.destroy()
  coins += value
  learned.add('collect')
  if (p.value >= 30 && tide < tides.length && !(wave instanceof Wave))
    moonPearls = Math.min(tides[tide], moonPearls + (p.value === 40 ? 2 : 1))
  save()
  tone(p.value === 20 ? 1120 : 880)
  if (!options.reduced)
    balance.animate(
      [{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }],
      250,
    )
}

async function travel() {
  if (restored < 3 || wave || stopped) return
  const destination = !grotto
  try {
    const texture = destination
      ? await Assets.load<Texture>('/grotto.webp')
      : reef
    if (stopped || wave || destination === grotto) return
    water.texture = texture
  } catch {
    hint('Could not load the grotto · Try again')
    return
  }
  grotto = destination
  if (grotto && !school.some((v) => v.fish.kind === 4))
    addFish(4, width * 0.5, 315, 0.85)
  showReef(false)
  save()
  hint(
    grotto
      ? 'Keep lanternfish fed · Adults in their glow drop moon pearls'
      : 'Welcome back to Pearl Lagoon',
  )
}
$('#travel').onclick = travel
$('#wave').addEventListener('click', (e) => {
  const target = e.target
  if (target instanceof HTMLButtonElement && target.matches('.kelp, .jelly'))
    tone(target.classList.contains('red') ? 120 : 510)
})
function addScent(meals: number, waste: number) {
  scent.value = Math.min(scentLimit, scent.value + meals + waste * wasteScent)
  if (scent.value >= scentLimit) return startRaid()
  if (scent.value >= scentLimit - wasteScent) {
    scent.classList.add('danger')
    if (!learned.has('scent')) hint('Slow down! Food scent attracts aliens')
  } else if (waste) hint('Wasted food leaves triple scent')
}

function protectedFish(view: FishView) {
  return (
    school.length === 1 ||
    (view.fish.kind >= 4 &&
      !school.some((other) => other !== view && other.fish.kind === view.fish.kind))
  )
}

function nextPrey() {
  let largest: Swimmer | undefined
  for (const view of school) {
    if (protectedFish(view)) continue
    if (!largest || view.fish.size > largest.size) largest = view.fish
  }
  return largest
}

function devour(fish: Swimmer) {
  const meal = food.find((p) => p.eater === fish)
  if (meal) meal.eater = undefined
  if (!options.reduced) mealBubbles.push({ x: fish.x, y: fish.y, age: 0 })
  school.find((view) => view.fish === fish)!.destroy({ children: true })
  const next = nextPrey()
  const warning = next ? 'Protect your ' + species[next.kind].name : 'Finish the raid!'
  hint(species[fish.kind].name + ' eaten · ' + warning)
  tone(110)
  save()
  return next
}

function startRaid() {
  const stage = grotto ? 4 : restored
  const hits = Math.min(savedRaidHits || Infinity, raidStages[stage].hits)
  savedRaidHits = 0
  const target = nextPrey()
  scent.classList.remove('danger')
  scent.value = 0
  const tips = {
    Hunter: 'Hit the side facing your fish or use arrow keys to push the hunter away',
    Armoured: 'Fire when the shield opens · Blocked shots slow your laser',
    Spitter: 'Shoot the fireballs (S) before they reach your fish',
  }
  hint(tips[raidKind])
  tone(125)
  const raid = new Raid(
    target,
    width,
    stage,
    hits,
    companion === 1,
    invader,
    raidKind,
    lasers[laser],
    devour,
    () => {
      if (!raid.hits) {
        const suggestLaser = !learned.has('raid') && laser === 0
        learned.add('raid')
        raidKind = aliens[(aliens.indexOf(raidKind) + 1) % Math.min(restored + 1, aliens.length)]
        wave = undefined
        hint(suggestLaser ? 'Alien repelled! Upgrade your laser beside the fish' : 'Alien repelled!')
        tone(920)
      }
      save()
    },
  )
  wave = raid
  if (!options.reduced) {
    for (const { fish } of school) {
      const dx = fish.x - invader.x
      const dy = fish.y - invader.y
      const impulse = 310 / Math.max(60, Math.hypot(dx, dy))
      fish.vx += dx * impulse
      fish.vy += dy * impulse
    }
  }
  save()
}

function startWave() {
  const next = corals[restored]
  if (wave || stopped) return
  if (grotto) {
    if (!tideReady()) return
  } else {
    if (!next || (!pending && coins < next.cost)) return
    if (!pending) coins -= next.cost
    pending = true
  }
  showReef(false)
  hint(
    grotto
      ? 'Guide every blue jellyfish · Avoid red ones'
      : 'Tap every green kelp ball before it reaches the sand',
  )
  wave = new Wave(grotto ? tide : restored, grotto, companion === 1, (won) => {
    wave = undefined
    if (!won) {
      refreshGoal()
      hint(
        grotto
          ? 'Try again · Tap blue before it surfaces and avoid red'
          : 'Kelp reached the sand · Tap Retry for a free attempt',
      )
      return
    }
    if (grotto) {
      tide++
      plantedAt = time
      moonPearls = 0
      if (tide === 1) addFish(5, width * 0.55, 220, 0.85)
      if (tide === 2) coins += 1000
      hint(
        [
          'A Moonwing joined your school · Adults earn double moons in the glow',
          'Second tide clear · +1000 pearls',
          'Every jellyfish is home!',
        ][tide - 1],
      )
      if (tide === tides.length) {
        $('#victory h1').textContent = 'Grotto saved!'
        $('#victory p').textContent =
          'All three tides are clear. Your mature Moonwings now make double moon pearls anywhere in the grotto.'
        $('#travel').hidden = true
        victory.showModal()
      }
      save()
      tone(920)
      return
    }
    pending = false
    restored++
    if (restored < aliens.length) raidKind = aliens[restored]
    plantedAt = time
    save()
    tone(720)
    hint(
      restored === 1
        ? 'Companions unlocked · Choose a helper in Reef'
        : next.name + ' planted!',
    )
    if (restored === corals.length) victory.showModal()
  })
  save()
}
reefButton.onclick = () => {
  showSchool(false)
  showReef(!!panel.hidden)
}
goal.onclick = () => {
  if (!grotto && restored === 3) travel()
  else startWave()
}

function schoolScale() {
  return (
    clamp(Math.sqrt(width / 1450), 0.52, 1.1) *
    Math.min(1, Math.sqrt(10 / school.length))
  )
}
function layout() {
  const next = (900 * app.screen.width) / app.screen.height
  const ratio = next / width
  for (const { fish } of school) {
    fish.x *= ratio
    fish.target.x *= ratio
  }
  for (const p of [...food, ...pearls, ...ripples, ...mealBubbles]) p.x *= ratio
  width = next
  scale = schoolScale()
  app.stage.scale.set(app.screen.height / 900)
  water.scale.set(Math.max(width / reef.width, 900 / reef.height) * 1.02)
  water.position.set((width - water.width) / 2, (900 - water.height) / 2)
}
layout()
app.renderer.on('resize', layout)

function animateWater() {
  backdrop(time, width, grotto, options.reduced)
  dust.clear()
  if (options.reduced) return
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
}

let explainedHunger = false
function updateHunger(dt: number) {
  checkpointIn -= dt
  for (let i = school.length - 1; i >= 0; i--) {
    const view = school[i]
    const fish = view.fish
    if (food.some((p) => p.eater === fish)) continue
    const previous = fish.mealTime
    fish.mealTime -= dt
    if (!explainedHunger && !learned.has('hunger') && fish.mealTime <= hungryAt) {
      explainedHunger = true
      hint('Tap near a hungry fish to feed it')
    }
    if (previous > urgentAt && fish.mealTime <= urgentAt) {
      hint(species[fish.kind].name + ' is starving · Feed it now!')
      tone(180)
    }
    if (fish.mealTime > 0) continue

    if (protectedFish(view)) {
      fish.size = Math.max(0.3, (Math.round(fish.size * 100) - 15) / 100)
      fish.mealTime = hungryAt
      hint(species[fish.kind].name + ' survived starvation but lost growth')
    } else {
      view.destroy({ children: true })
      hint(species[fish.kind].name + ' starved · Buy a replacement above')
    }
    tone(110)
    checkpointIn = 0
  }
}

function hungerUnit() {
  return Math.max(1, 0.75 / app.stage.scale.x)
}

function drawHunger(fish: Swimmer) {
  const unit = hungerUnit()
  const x = clamp(fish.x, 38 * unit, width - 38 * unit)
  const y = fish.y + (fish.y < 185 ? 35 : -24) * unit
  const urgent = fish.mealTime <= urgentAt
  const color = urgent ? 0xff5151 : 0xffbf40
  if (!options.reduced && !learned.has('hunger')) {
    const pulse = (1 + Math.sin(time * 5)) / 2
    effects
      .roundRect(x - 36 * unit, y - 11 * unit, 67 * unit, 22 * unit, 11 * unit)
      .stroke({ color, width: 4 * unit, alpha: pulse * 0.8 })
  }
  effects
    .roundRect(x - 26 * unit, y - 6 * unit, 52 * unit, 12 * unit, 6 * unit)
    .fill(0x082133)
    .stroke({ color, width: 1.5 * unit })
    .roundRect(
      x - 23 * unit,
      y - 3 * unit,
      (46 * unit * fish.mealTime) / hungryAt,
      6 * unit,
      3 * unit,
    )
    .fill(color)
    .circle(x - 25 * unit, y, 10 * unit)
    .fill(color)
    .stroke({ color: 0x401e1b, width: 1.5 * unit })
  if (urgent) {
    effects
      .roundRect(x - 27 * unit, y - 7 * unit, 4 * unit, 9 * unit, 2 * unit)
      .fill(0xffffff)
      .circle(x - 25 * unit, y + 5 * unit, 2 * unit)
      .fill(0xffffff)
  } else {
    effects.texture(pellet, 0xffffff, x - 34 * unit, y - 7 * unit, 18 * unit, 14 * unit)
  }
}

function drawCue(feeding: boolean) {
  const feed = !learned.has('feed') && school.find((v) => v.fish.mealTime <= hungryAt)?.fish
  const pearl = pearls[0]?.sprite
  if (!feeding || !notice.hidden || food.length || (!feed && (learned.has('collect') || !pearl))) {
    if (!cue.hidden) cue.hidden = true
    return
  }
  const x = feed ? feed.x : pearl.x
  const y = feed ? feed.y : pearl.y
  const unit = 1 / app.stage.scale.x
  const phase = options.reduced ? 0.5 : (time / 1.6) % 1
  if (feed) {
    effects
      .circle(x, y, 9 * unit)
      .stroke({ color: 0xffffff, width: 2 * unit })
      .circle(x, y, (12 + 24 * phase) * unit)
      .stroke({ color: 0xcaffff, width: 2 * unit, alpha: 1 - phase })
  } else {
    const r = pearl.width / 2
    effects
      .star(x + r, y - r, 4, (7 + 7 * Math.sin(phase * Math.PI)) * unit, 2 * unit)
      .fill(0xffed96)
  }
  const message = feed ? 'Tap to feed' : 'Tap to collect'
  if (cue.textContent !== message) cue.textContent = message
  cue.style.left = clamp(x / unit, 80, innerWidth - 80) + 'px'
  cue.style.top = y / unit - (feed ? 40 : pearl.width / unit / 2 + 16) + 'px'
  if (cue.hidden) cue.hidden = false
}

app.ticker.add((ticker) => {
  if (stopped || document.hidden) return
  const dt = Math.min(ticker.deltaMS / 1000, 0.05)
  scale += (schoolScale() - scale) * Math.min(1, dt * 2)
  time += dt
  animateWater()
  score(grotto, !!wave)
  if (wave instanceof Raid) wave.update(dt, width)
  else wave?.update(dt, options.reduced)
  const feeding =
    !opening && !wave && !victory.open && panel.hidden === true && schoolPanel.hidden === true
  if (feeding && scent.value > 0) {
    scent.value = Math.max(0, scent.value - dt / 5)
    if (scent.value < scentLimit - wasteScent && scent.classList.contains('danger')) {
      scent.classList.remove('danger')
      learned.add('scent')
    }
  }
  shadow.clear()
  if (invader.visible)
    shadow.rect(0, 0, width, 900).fill({ color: 0x130d40, alpha: 0.38 })
  for (const [i, sprite] of companions.entries()) {
    sprite.visible = restored > 0 && i === companion
    if (!sprite.visible) continue
    const phase = time * (i ? 0.23 : 0.14)
    const size = ((i ? 145 : 102) * scale) / sprite.texture.width
    sprite.scale.set(Math.cos(phase) < 0 ? -size : size, size)
    sprite.position.set(
      width * (0.5 + 0.31 * Math.sin(phase)),
      i ? 445 + 75 * Math.sin(time * 0.7) : 702 + 3 * Math.sin(time * 8),
    )
    sprite.rotation = 0.06 * Math.sin(time * (i ? 2 : 7))
  }
  for (const [i, sprite] of garden.children.entries()) {
    sprite.visible = i < (grotto ? tide : restored)
    sprite.tint = grotto ? 0x91deff : 0xffffff
    if (!sprite.visible) continue
    const coral = corals[i]
    sprite.position.set(width * coral.x, coral.y)
    const size =
      (i === 2 ? 155 : 220) *
      scale *
      (i === restored - 1 ? Math.min(1, (time - plantedAt) * 1.5) : 1)
    sprite.setSize(size)
    sprite.skew.x = options.reduced ? 0 : 0.025 * Math.sin(time + i)
  }
  // texture() draws at the last fill's alpha, which clear() keeps, so the
  // fading meal bubbles from last frame would otherwise ghost the pellets.
  effects.clear().setFillStyle({ alpha: 1 })
  if (wave instanceof Raid && wave.target) {
    const prey = wave.target
    const r = Math.max(35, species[prey.kind].width * prey.size * scale * 0.38)
    effects.circle(prey.x, prey.y, r)
      .stroke({ color: 0xffd569, width: 3 })
  }
  if (feeding) updateHunger(dt)
  const neighbors = school.map((view) => view.fish)
  const waste = feeding ? sinkFood(food, neighbors, dt, scale) : 0
  for (const p of food) {
    const tilt = options.reduced ? 0 : 0.28 * Math.sin(p.age * 3)
    effects.context
      .save()
      .rotate(tilt)
      .translate(p.x, p.y)
      .texture(pellet, 0xffffff, -15, -11.5, 30, 23)
      .restore()
  }
  let meals = 0
  const lanterns = neighbors.filter((f) => f.kind === 4 && f.mealTime > hungryAt)
  const range = (fish: Swimmer) => Math.min(280, width * 0.36) * fish.size
  if (grotto && !wave)
    for (const lantern of lanterns) {
      dust
        .circle(lantern.x, lantern.y, range(lantern))
        .fill({ color: 0x6bffff, alpha: 0.07 })
        .stroke({ color: 0x84ffff, alpha: 0.38, width: 2 })
    }
  for (const view of school) {
    const fish = view.fish
    const meal = feeding ? food.find((p) => p.eater === fish) : undefined
    const eaten = fish.swim(
      dt, width, meal, scale, neighbors, invader.visible ? invader : undefined,
    )
    const type = species[fish.kind]
    if (eaten) {
      food.splice(food.indexOf(eaten), 1)
      meals++
      if (!learned.has('feed')) hint('Well-fed fish drop pearls every few seconds')
      learned.add('feed')
      if (fish.mealTime <= hungryAt) learned.add('hunger')
      const wasGrown = fish.size >= 1.1
      fish.eat(richFood)
      if (!wasGrown && fish.size >= 1.1 && !type.golden && !wave && !grotto)
        hint(type.name + ' matured · Golden pearls are worth 20')
      tone(425)
      if (!options.reduced) mealBubbles.push({ x: eaten.x, y: eaten.y, age: 0 })
    }
    if (feeding && fish.produce(dt, pearlLimit - pearls.length)) {
      const mature = fish.size >= 1.1 || type.golden
      const lit =
        grotto &&
        lanterns.some((l) => Math.hypot(l.x - fish.x, l.y - fish.y) <= range(l))
      const double =
        fish.kind === 5 && mature && grotto && (lit || tide === 3)
      const lunar = lit && (mature || fish.kind === 4)
      for (let n = 0; n < type.pearls; n++)
        dropPearl(
          fish.x + (n - (type.pearls - 1) / 2) * 36,
          fish.y + 25,
          double ? 40 : lunar ? 30 : mature ? 20 : 10,
        )
      checkpointIn = 0
    }
    view.animate(scale)
    if (feeding && !meal && fish.mealTime <= hungryAt) drawHunger(fish)
  }
  if (meals || waste) addScent(meals, waste)
  if (feeding && !wave) {
    if (net && pearls[0]?.age >= 3) collect(0)
    else if (meals || waste || checkpointIn <= 0) save()
  }
  for (const [i, p] of pearls.entries()) {
    if (feeding) p.age += dt
    p.y = Math.min(640 + 20 * Math.sin(p.x), p.y + dt * 98)
    p.sprite.position.set(
      p.x,
      p.y + (options.reduced ? 0 : 4 * Math.sin(time * 2 + i)),
    )
    const radius =
      (width < 650 ? 23 : 19) *
      (p.value >= 30 ? 1.35 : p.value === 20 ? 1.18 : 1)
    p.sprite.setSize(radius * 2)
    const glint = options.reduced ? 8 : 7 + Math.sin(time * 3 + i) * 6
    effects
      .star(p.x - radius * 0.57, p.sprite.y - radius, 4, glint, glint * 0.2)
      .fill(0xfffbc3)
  }
  drawCue(feeding)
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
})

function positionReef() {
  if (panel.hidden) return
  const button = reefButton.getBoundingClientRect()
  panel.style.setProperty('--anchor', button.left + button.width / 2 + 'px')
  panel.style.setProperty('--top', header.getBoundingClientRect().bottom + 14 + 'px')
}
window.addEventListener('resize', () => {
  positionReef()
  if (!schoolPanel.hidden) showSchool(true)
})
header.addEventListener('pointerdown', (event) => {
  const path = event.composedPath()
  if (!panel.hidden && !path.includes(reefButton)) showReef(false)
  if (!schoolPanel.hidden && !path.includes(schoolButton)) showSchool(false)
})
schoolButton.querySelector('i')!.replaceWith(fishIcon(0))
schoolButton.onclick = () => showSchool(!!schoolPanel.hidden)

// Every species with its trait: owned ones with a count, the rest as silhouettes.
function showSchool(open: boolean) {
  schoolPanel.hidden = !open
  schoolButton.setAttribute('aria-expanded', String(open))
  if (!open) return
  showReef(false)
  const counts = species.map((_, kind) => school.filter((v) => v.fish.kind === kind).length)
  const heading = document.createElement('h2')
  heading.innerHTML = `Your school<small>${counts.filter(Boolean).length} / ${species.length} found</small>`
  const rows = species.map(({ name, cost, trait }, kind) => {
    const row = document.createElement('div')
    row.className = counts[kind] ? 'owned' : 'unknown'
    row.append(fishIcon(kind))
    const tag = counts[kind] ? '×' + counts[kind] : kind < 4 ? `<span class="price">${cost}</span>` : 'Grotto'
    row.insertAdjacentHTML('beforeend', `<p><strong>${name}</strong>${trait}</p><em>${tag}</em>`)
    return row
  })
  schoolPanel.firstElementChild!.replaceChildren(heading, ...rows)
  const button = schoolButton.getBoundingClientRect()
  schoolPanel.style.setProperty('--anchor', button.left + button.width / 2 + 'px')
  schoolPanel.style.setProperty('--top', header.getBoundingClientRect().bottom + 14 + 'px')
}

function showReef(open: boolean) {
  panel.hidden = !open
  reefButton.setAttribute('aria-expanded', String(open))
  reefContents.replaceChildren()
  if (!open) return
  if (!learned.has('reef') && coins >= corals[0].cost) {
    learned.add('reef')
    save()
  }
  const next = corals[restored]
  if (next) {
    const plant = document.createElement('button')
    plant.className = 'plant'
    plant.innerHTML = `<i style="background-position:${(restored % 2) * 100}% ${Math.floor(restored / 2) * 100}%"></i><span>${pending ? 'Retry' : 'Plant'} ${next.name}<small>${pending ? 'Free retry' : next.cost + ' pearls'} · Clear the kelp</small></span>`
    plant.disabled = !pending && coins < next.cost
    plant.onclick = startWave
    reefContents.append(plant)
  } else {
    const visit = document.createElement('button')
    visit.className = 'plant'
    visit.textContent = grotto
      ? '‹ Return to Pearl Lagoon'
      : 'Visit Moonlit Grotto ›'
    visit.onclick = travel
    reefContents.append(visit)
    if (grotto) {
      const details = document.createElement('small')
      details.textContent =
        tide === 3
          ? 'All tides cleared · Mature Moonwings earn 40'
          : 'Well-fed lanternfish and adults in their glow drop blue pearls. Collect them to start a tide.'
      reefContents.append(details)
    }
  }
  if (restored) {
    const choices = document.createElement('div')
    for (const [i, name] of ['Hermit crab', 'Sea turtle'].entries()) {
      const button = document.createElement('button')
      button.className = 'upgrade companion'
      button.setAttribute('aria-pressed', String(companion === i))
      button.innerHTML = `<i style="background-position:${i * 100}% 0"></i>${name}<small>${i ? '1.5s more per target' : '+5 per pearl'}</small>`
      button.onclick = () => {
        companion = i
        save()
        showReef(true)
      }
      choices.append(button)
    }
    reefContents.append(choices)
  }
  const upgrades = document.createElement('div')
  for (const [i, name] of ['Rich food', 'Pearl net'].entries()) {
    const owned = i === 0 ? richFood : net
    const cost = i === 0 ? 150 : 400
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
      showReef(true)
    }
    upgrades.append(button)
  }
  reefContents.append(upgrades)
  positionReef()
}
let resetMeter: (() => void) | undefined
function togglePause() {
  stopped = !stopped
  $('#resume').textContent = opening ? 'Back' : 'Resume'
  $('#home-link').hidden = opening
  $('#paused').textContent = opening ? 'Settings' : 'Lagoon paused'
  mix(stopped)
  refreshGoal()
  $('#wave').inert = stopped
  resetMeter?.()
  showReef(false)
  showSchool(false)
  pause.classList.toggle('play', stopped)
  pause.setAttribute('aria-label', stopped ? 'Resume' : 'Pause and settings')
  clearTimeout(timer)
  notice.hidden = true
  if (stopped) {
    cue.hidden = true
    if (!opening) save()
    app.stop()
    settings.showModal()
  } else {
    settings.close()
    app.start()
  }
}
for (const key of ['music', 'effects', 'reduced'] as const) {
  const input = document.querySelector<HTMLInputElement>('#' + key)!
  input.checked = options[key]
  input.onchange = () => {
    options[key] = input.checked
    document.body.classList.toggle('reduced', options.reduced)
    save()
  }
}
document.body.classList.toggle('reduced', options.reduced)
for (const input of document.querySelectorAll<HTMLInputElement>('#light input')) {
  input.checked = input.value === light
  input.onchange = () => {
    light = input.value
    $('#lighting').className = light
    save()
  }
}
settings.oncancel = (e) => {
  e.preventDefault()
  togglePause()
}
$('#resume').onclick = togglePause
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
      !wave &&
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
  if (
    opening ||
    victory.open ||
    settings.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  document.body.classList.add('keyboard')
  if (e.key === 'Escape') {
    e.preventDefault()
    if (!panel.hidden) {
      showReef(false)
      reefButton.focus({ preventScroll: true })
    } else if (!schoolPanel.hidden) {
      showSchool(false)
      schoolButton.focus({ preventScroll: true })
    } else togglePause()
    return
  }
  if (wave instanceof Raid && e.key.startsWith('Arrow')) {
    e.preventDefault()
    if (!e.repeat) wave.fire(e.key)
  }
  if (wave && !e.repeat && /^[a-z]$/i.test(e.key))
    document
      .querySelector<HTMLButtonElement>(
        '#wave button:not([hidden])[data-key="' + e.key.toUpperCase() + '"]',
      )
      ?.click()
})
canvas.onpointerdown = (e) => {
  if (opening || stopped || wave || e.button !== 0) return
  if (!panel.hidden || !schoolPanel.hidden) {
    showReef(false)
    showSchool(false)
    return
  }
  notice.hidden = true
  const x = e.clientX / app.stage.scale.x
  const y = e.clientY / app.stage.scale.y
  const index = pearls.findIndex(
    (p) => Math.hypot(p.x - x, p.y - y) < Math.max(36, 24 / app.stage.scale.x),
  )
  if (index >= 0) {
    collect(index)
  } else {
    if (food.length >= 2) {
      hint('Only two pellets at once · Uneaten food attracts aliens')
      return
    }
    food.push({
      x: clamp(x, 50 * scale, width - 50 * scale),
      y: clamp(y, 60, 575),
      age: 0,
    })
    if (school.every(({ fish }) => fish.mealTime >= fullAt))
      hint('Everyone is full · Wait for a hunger bar')
    tone(220)
  }
  if (!options.reduced) ripples.push({ x, y, age: 0 })
}
manageSave()
app.ticker.addOnce(() => canvas.classList.add('ready'))
play.disabled = false
play.textContent = returning ? 'Continue' : 'Play'
$('#actions').inert = false
$('#help').onclick = () =>
  document.querySelector<HTMLDialogElement>('#guide')!.showModal()
$('#manage').onclick = togglePause
$('#home-link').onclick = () => location.reload()
if (corrupt) {
  play.textContent = 'Play without saving'
  $('#save-status').textContent =
    'Save could not be read. Export it for recovery, import a backup or start a new game.'
}
play.onclick = () => {
  opening = false
  notice.hidden = true
  home.hidden = true
  document.body.classList.remove('opening')
  tone(650)
  if (savedRaidHits) return startRaid()
  if (grotto) hint('Keep lanternfish fed for moon pearls')
  else if (pending) hint('Tap Retry to clear the kelp')
  else if (restored === 3) hint('Moonlit Grotto is open · Tap the top button to visit')
  save()
}

