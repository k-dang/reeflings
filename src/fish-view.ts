import { Container, MeshPlane, Rectangle, Texture } from 'pixi.js'
import { clamp, species, Swimmer } from './lagoon'

// Landmarks in the side atlas, measured relative to each frame.
const poses = [
  {
    frame: [99, 0, 740, 446],
    eye: [625, 133],
    mouth: [694, 122],
    fin: [427, 304],
    tail: 0.6,
    front: 1.02,
  },
  {
    frame: [1055, 16, 537, 404],
    eye: [459, 194],
    mouth: [509, 204],
    fin: [349, 252],
    tail: 0.56,
    front: 0.83,
  },
  {
    frame: [201, 482, 518, 367],
    eye: null,
    mouth: [421, 171],
    fin: [272, 201],
    tail: 0.26,
    front: 1.12,
  },
  {
    frame: [1017, 469, 600, 385],
    eye: [535, 195],
    mouth: [576, 201],
    fin: [437, 218],
    tail: 0.39,
    front: 0.98,
  },
  {
    frame: [35, 145, 550, 350],
    eye: [445, 161],
    mouth: [502, 171],
    fin: [324, 204],
    tail: 0.42,
    front: 1.12,
  },
  {
    frame: [630, 85, 578, 455],
    eye: [487, 231],
    mouth: [544, 249],
    fin: [378, 324],
    tail: 0.55,
    front: 0.88,
  },
]

export function fishTextures(side: Texture, front: Texture, moon: Texture) {
  const cell = front.width / 2
  return poses.map(({ frame }, i) =>
    i >= 4
      ? {
          side: new Texture({
            source: moon.source,
            frame: new Rectangle(...frame),
          }),
          front: new Texture({
            source: moon.source,
            frame: new Rectangle(
              ((i - 4) * moon.width) / 2,
              moon.height / 2,
              moon.width / 2,
              moon.height / 2,
            ),
          }),
        }
      : {
          side: new Texture({
            source: side.source,
            frame: new Rectangle(...frame),
          }),
          front: new Texture({
            source: front.source,
            frame: new Rectangle(
              (i % 2) * cell,
              Math.floor(i / 2) * cell,
              cell,
              cell,
            ),
          }),
        },
  )
}

export class FishView extends Container {
  private side: MeshPlane
  private front: MeshPlane
  private weights: { tail: number; fin: number; eye: number; jaw: number }[] =
    []

  constructor(
    readonly fish: Swimmer,
    textures: { side: Texture; front: Texture },
  ) {
    super()
    const pose = poses[fish.kind]
    this.side = this.addChild(
      new MeshPlane({ texture: textures.side, verticesX: 29, verticesY: 17 }),
    )
    this.front = this.addChild(
      new MeshPlane({ texture: textures.front, verticesX: 13, verticesY: 9 }),
    )
    const { width: w, height: h } = textures.side
    this.side.pivot.set(pose.mouth[0] - species[fish.kind].mouth * w, h * 0.5)
    this.front.pivot.set(
      textures.front.width * 0.5,
      textures.front.height * 0.5,
    )
    const { positions } = this.side.geometry
    for (let i = 0; i < positions.length; i += 2) {
      const x = positions[i],
        y = positions[i + 1]
      const influence = ([cx, cy]: number[], rx: number, ry: number) =>
        Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
      this.weights.push({
        tail: Math.max(0, 1 - x / (w * pose.tail)) ** 1.4,
        fin: influence(pose.fin, fish.kind === 0 ? 110 : 49, 49),
        eye: pose.eye ? influence(pose.eye, 43, 45) : 0,
        jaw: influence(pose.mouth, 38, 43),
      })
    }
  }

  animate(scale: number) {
    const f = this.fish,
      pose = poses[f.kind]
    const { width: w, height: h } = this.side.texture
    const size = (species[f.kind].width * f.size * scale) / w
    const yaw = Math.cos(f.turn * Math.PI)
    const front = clamp((0.65 - Math.abs(yaw)) * 3.6, 0, 1)
    const gulp = Math.sin((Math.PI * f.bite) / 0.65)
    const puff = f.kind === 2 ? 0.32 * gulp : 0.04 * gulp
    const blink = f.blinkIn < 0.21 ? Math.sin((Math.PI * f.blinkIn) / 0.21) : 0
    const finBeat = Math.sin(f.phase * 1.65)
    const breath = Math.sin(f.rhythm * 1.6)
    this.position.set(f.x, f.y + (1 - f.gape) * breath * (f.kind === 2 ? 7 : 3))
    this.rotation =
      f.facing * yaw * clamp(f.vy * 0.002, -0.34, 0.34) * (1 - f.gape)
    this.scale.set(
      size * (1 + puff),
      size * (1 + puff + 0.05 * gulp + 0.01 * breath),
    )
    this.side.visible = front < 1
    this.front.visible = front > 0
    if (this.front.visible) {
      const face = this.front
      face.alpha = Math.min(1, front * 2)
      face.scale.set((h * pose.front) / face.texture.height)
      const { positions, uvs } = face.geometry
      for (let i = 0; i < positions.length; i += 2) {
        const u = uvs[i],
          v = uvs[i + 1],
          edge = (2 * u - 1) ** 2
        positions[i] =
          face.texture.width * (u + 0.04 * edge * finBeat * (u - 0.5))
        positions[i + 1] = face.texture.height * (v + 0.045 * edge * finBeat)
      }
      face.geometry.getBuffer('aPosition').update()
    }
    if (!this.side.visible) return
    this.side.alpha = Math.min(1, (1 - front) * 2)
    this.side.scale.x =
      f.facing * Math.sign(yaw) * (0.48 + 0.52 * Math.abs(yaw))
    const { positions, uvs } = this.side.geometry
    const sweep = f.kind === 2 ? 0.055 : 0.12
    const jaw = f.gape * 0.48 - 0.18 + 0.085 * breath
    for (let i = 0; i < positions.length; i += 2) {
      const u = uvs[i],
        v = uvs[i + 1]
      const { tail, fin, eye, jaw: lip } = this.weights[i / 2]
      const wave = f.phase + u * 6 + v * 0.85
      positions[i] =
        w *
        (u +
          0.065 * tail * Math.sin(wave) +
          0.017 * fin * finBeat +
          0.014 * lip * f.gape)
      positions[i + 1] =
        h *
          (v +
            tail * sweep * (Math.cos(wave) + (v - 0.5) * Math.sin(wave)) +
            0.04 * fin * finBeat) +
        lip * jaw * (v * h - pose.mouth[1]) -
        eye * blink * 0.96 * (v * h - (pose.eye?.[1] ?? 0))
    }
    this.side.geometry.getBuffer('aPosition').update()
  }
}
