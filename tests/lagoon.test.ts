import { expect, test } from 'bun:test'
import { Swimmer, fullAt, hungryAt, sinkFood, type Pellet } from '../src/lagoon'
import { parseSave } from '../src/saves'

test('pellets can drift into reach, but a full fish ignores them all the way to the sand', () => {
  const fish = new Swimmer(1, 200, 400, 1, 1)
  const food: Pellet[] = [{ x: 200, y: 100, age: 0 }]
  fish.mealTime = fullAt - 1
  sinkFood(food, [fish], 1, 1)
  expect(food[0].eater).toBeUndefined()
  sinkFood(food, [fish], 1, 1)
  expect(food[0].eater).toBe(fish)

  fish.eat(false)
  const extra: Pellet[] = [{ x: 200, y: 400, age: 0 }]
  sinkFood(extra, [fish], 0.1, 1)
  expect(extra[0].eater).toBeUndefined()
  expect(sinkFood(extra, [fish], 4, 1)).toBe(1)
  expect(extra).toHaveLength(0)
})

test('Darters have longer reach, hungry fish chase distant food, and each claims one pellet', () => {
  const darter = new Swimmer(3, 500, 300, 1, 1)
  const puffer = new Swimmer(2, 400, 300, 1, 1)
  darter.mealTime = puffer.mealTime = fullAt - 1
  const food: Pellet[] = [{ x: 200, y: 300, age: 0 }, { x: 200, y: 300, age: 0 }]
  sinkFood(food, [puffer, darter], 0.01, 1)
  expect(food[0].eater).toBe(darter)
  expect(food[1].eater).toBeUndefined()
  puffer.mealTime = hungryAt
  sinkFood(food, [puffer, darter], 0.01, 1)
  expect(food[1].eater).toBe(puffer)
})

test('hunger pauses production and a meal restores only part of the appetite', () => {
  const fish = new Swimmer(3, 0, 0, 0.8, 1)
  expect(fish.produce(7, 2)).toBe(false)
  fish.mealTime = 10
  fish.eat(false)
  expect(fish.mealTime).toBe(32.5)
  expect(fish.produce(20, 2)).toBe(false)
  fish.eat(false)
  expect(fish.produce(1, 2)).toBe(false)
  expect(fish.produce(1, 2)).toBe(true)
  expect(fish.produce(1, 2)).toBe(false)
})

test('mature Puffers wait for two free slots and cannot bank unlimited pearls', () => {
  const fish = new Swimmer(2, 0, 0, 1.1, 1)
  expect(fish.produce(30, 1)).toBe(false)
  expect(fish.produce(0, 2)).toBe(true)
  expect(fish.produce(5, 2)).toBe(false)
  expect(fish.produce(1, 2)).toBe(true)
})

test('old saves have a basic laser and new saves validate raid and production progress', () => {
  const old = parseSave(JSON.stringify({ kinds: [3], coins: 0, raidHits: 2 }))
  expect(old.laser).toBe(0)
  expect(old.raidKind).toBe('Hunter')
  expect(old.raidHits).toBe(2)
  const progress = { ...old, laser: 3, restored: 2, raidKind: 'Spitter', scent: 0, pearlTimes: [5] }
  expect(parseSave(JSON.stringify(progress))).toEqual(progress)
  for (const bad of [{ laser: 4 }, { raidKind: 'Unknown' }, { restored: 0 }, { pearlTimes: [10] }, { scent: 8 }])
    expect(() => parseSave(JSON.stringify({ ...progress, ...bad }))).toThrow()
})
