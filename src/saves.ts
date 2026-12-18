import {
  aliens, juvenileInterval, lasers, limit, mealInterval, pearlLimit,
  raidStages, scentLimit, species, type Alien,
} from './lagoon'
import { corals, tides } from './reef'

const key = 'lagoon-v1'
const lessons = ['feed', 'collect', 'hunger', 'scent', 'raid', 'reef'] as const
export type Lesson = (typeof lessons)[number]
const integer = (n: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max

export function parseSave(raw: string) {
  const data = JSON.parse(raw)
  const {
    version = 1,
    learned = lessons,
    coins,
    kinds,
    sizes = [],
    mealTimes = [],
    pearlTimes = [],
    scent = 0,
    light = '',
    restored = 0,
    pending = false,
    richFood = false,
    net = false,
    grotto = false,
    raidHits = 0,
    raidKind = aliens[Math.min(restored, aliens.length - 1)],
    laser = 0,
    tide = 0,
    moonPearls = 0,
    companion = 0,
    options = {},
    loose,
  } = data
  if (
    version !== 1 ||
    !Array.isArray(learned) ||
    !learned.every((lesson) => lessons.includes(lesson)) ||
    !integer(coins) ||
    !Array.isArray(kinds) ||
    !kinds.length ||
    kinds.length > limit + 2 ||
    !kinds.every((k) => integer(k, species.length - 1)) ||
    !Array.isArray(sizes) ||
    (sizes.length !== 0 && sizes.length !== kinds.length) ||
    !sizes.every((n) => Number.isFinite(n) && n >= 0.3 && n <= 1.15) ||
    !Array.isArray(mealTimes) ||
    (mealTimes.length !== 0 && mealTimes.length !== kinds.length) ||
    !mealTimes.every((n) => Number.isFinite(n) && n > 0 && n <= mealInterval) ||
    !Array.isArray(pearlTimes) ||
    (pearlTimes.length !== 0 && pearlTimes.length !== kinds.length) ||
    !pearlTimes.every((n) => Number.isFinite(n) && n >= 0 && n <= juvenileInterval) ||
    !Number.isFinite(scent) || scent < 0 || scent >= scentLimit ||
    !['', 'sunset', 'moonlight'].includes(light) ||
    !integer(restored, corals.length) ||
    !integer(laser, lasers.length - 1) ||
    !aliens.includes(raidKind) || aliens.indexOf(raidKind) > restored ||
    !integer(raidHits, raidStages[grotto ? 4 : restored].hits) ||
    !integer(tide, tides.length) ||
    !integer(moonPearls, tides[tide] ?? 0) ||
    !integer(companion, 1) ||
    (pending && restored === corals.length) ||
    ((grotto || tide > 0) && restored < corals.length) ||
    (grotto && !kinds.includes(4)) ||
    (tide > 0 && !kinds.includes(5)) ||
    ![pending, richFood, net, grotto].every(
      (flag) => typeof flag === 'boolean',
    ) ||
    !options ||
    typeof options !== 'object' ||
    Array.isArray(options) ||
    !Object.entries(options).every(
      ([k, v]) =>
        ['music', 'effects', 'reduced'].includes(k) && typeof v === 'boolean',
    ) ||
    (loose !== undefined &&
      (!Array.isArray(loose) ||
        loose.length > pearlLimit ||
        !loose.every(
          (p) =>
            p &&
            Number.isFinite(p.x) &&
            p.x >= 0 &&
            p.x <= 1 &&
            Number.isFinite(p.y) &&
            p.y >= 0 &&
            p.y <= 900 &&
            [10, 20, 30, 40].includes(p.value),
        )))
  )
    throw Error('Invalid Reeflings save')
  return {
    version,
    learned: learned as Lesson[],
    coins,
    kinds,
    sizes,
    mealTimes,
    pearlTimes,
    scent,
    light,
    restored,
    pending,
    richFood,
    net,
    grotto,
    raidHits,
    raidKind: raidKind as Alien,
    laser,
    tide,
    moonPearls,
    companion,
    options,
    loose,
  }
}

export function manageSave() {
  const button = (id: string) =>
    document.querySelector<HTMLButtonElement>('#' + id)!
  const file = document.querySelector<HTMLInputElement>('#file')!
  const status = document.querySelector('#save-status')!
  const confirm = document.querySelector<HTMLDialogElement>('#confirm')!
  function replace(save: string | null) {
    button('replace').textContent = save ? 'Import' : 'New game'
    confirm.returnValue = 'cancel'
    confirm.onclose = () => {
      if (confirm.returnValue !== 'replace') return
      try {
        if (save) localStorage.setItem(key, save)
        else localStorage.removeItem(key)
        location.reload()
      } catch {
        status.textContent = 'Cannot update browser storage.'
      }
    }
    confirm.showModal()
  }
  button('reset').onclick = () => replace(null)
  button('import').onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files?.[0]
    if (!selected) return
    file.value = ''
    try {
      if (selected.size > 64000) throw Error()
      replace(JSON.stringify(parseSave(await selected.text())))
    } catch {
      status.textContent = 'Invalid save file. Your lagoon is unchanged.'
    }
  }
  button('export').onclick = () => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) {
        status.textContent = 'Start a game to create a save.'
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([raw], { type: 'application/json' }),
      )
      a.download = 'reeflings-save.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch {
      status.textContent = 'Cannot read browser storage.'
    }
  }
}
