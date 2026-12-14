import { Container, MeshPlane, Rectangle, Sprite, Texture } from 'pixi.js'

function paint(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const bitmap = document.createElement('canvas')
  bitmap.width = w
  bitmap.height = h
  draw(bitmap.getContext('2d')!)
  return Texture.from(bitmap)
}

export function foodPellet(icons: Texture) {
  // Isolate the front pellet beside the open tin in the Feed icon.
  const pellet = paint(88, 68, (c) => {
    c.beginPath()
    c.ellipse(44, 34, 37, 26, -0.08, 0, Math.PI * 2)
    c.save()
    c.clip()
    c.drawImage(icons.source.resource, 392, 467, 88, 68, 0, 0, 88, 68)
    c.restore()
    const rim = c.createLinearGradient(0, 6, 0, 62)
    rim.addColorStop(0, '#fff2ad')
    rim.addColorStop(0.55, '#ffae4a')
    rim.addColorStop(1, '#9e351a')
    c.strokeStyle = rim
    c.lineWidth = 4
    c.stroke()
  })
  pellet.source.autoGenerateMipmaps = true
  return pellet
}

function sunlight() {
  return paint(512, 512, (c) => {
    for (const [x, w] of [
      [80, 12],
      [120, 44],
      [158, 9],
      [166, 6],
      [198, 25],
      [210, 5],
    ]) {
      const g = c.createLinearGradient(0, 0, 0, 512)
      g.addColorStop(0, '#fffeccaf')
      g.addColorStop(1, '#d6fffe00')
      c.fillStyle = g
      c.filter = 'blur(6px)'
      c.beginPath()
      c.moveTo(x, -10)
      c.lineTo(x + w, -10)
      c.lineTo(x * 1.7 + 70 + w * 2, 512)
      c.lineTo(x * 1.7 + 70, 512)
      c.fill()
    }
  })
}

// Trace bright ridges between neighboring wave cells once, then move them with the water.
function caustics() {
  return paint(768, 160, (c) => {
    const pixels = c.createImageData(768, 160)
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 768; x++) {
        const u = x / 60 + 0.26 * Math.sin(y * 0.19 + x * 0.04)
        const v = y / 27 + 0.21 * Math.sin(x * 0.09 + y * 0.06)
        let first = 10,
          second = 10
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++)
          for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
            const d =
              (i + 0.4 * Math.sin(i * 9 + j * 17) - u) ** 2 +
              (j + 0.38 * Math.cos(i * 11 - j * 3) - v) ** 2
            if (d < first) {
              second = first
              first = d
            } else if (d < second) second = d
          }
        const p = 4 * (x + y * 768)
        pixels.data[p] = 224
        pixels.data[p + 1] = pixels.data[p + 2] = 255
        pixels.data[p + 3] =
          255 *
          Math.exp(-12 * (second - first)) *
          Math.sin((Math.PI * y) / 160) *
          Math.sin((Math.PI * x) / 768)
      }
    c.putImageData(pixels, 0, 0)
  })
}

export function scenery(stage: Container, kelp: Texture) {
  const ray = stage.addChild(new Sprite(sunlight()))
  const sand = stage.addChild(
    new MeshPlane({ texture: caustics(), verticesX: 27, verticesY: 11 }),
  )
  const dot = paint(24, 24, (c) => {
    c.fillStyle = '#ffffea'
    c.beginPath()
    c.arc(12, 12, 10, 0, Math.PI * 2)
    c.fill()
  })
  const bubble = paint(48, 48, (c) => {
    c.strokeStyle = '#c9faffac'
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(24, 24, 21, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = '#ffffffef'
    c.beginPath()
    c.arc(17, 12, 4, 0, Math.PI * 2)
    c.fill()
  })
  const particles = Array.from({ length: 170 }, (_, i) => {
    const air = i >= 125
    const s = stage.addChild(new Sprite(air ? bubble : dot))
    s.anchor.set(0.5)
    const size = air ? 5 + Math.random() ** 2 * 16 : 2 + Math.random() * 3
    s.setSize(size)
    return {
      s,
      x: Math.random(),
      y: Math.random() * 900,
      speed: air ? 24 + size * 2 : 3 + (i % 5),
      air,
    }
  })
  const frames = [0, 1].map(
    (i) =>
      new Texture({
        source: kelp.source,
        frame: new Rectangle(
          (i * kelp.width) / 2,
          0,
          kelp.width / 2,
          kelp.height,
        ),
      }),
  )
  const plants = [0, 1, 2, 3].map(() => {
    const mesh = stage.addChild(
      new MeshPlane({ texture: frames[0], verticesX: 3, verticesY: 18 }),
    )
    mesh.pivot.set(kelp.width / 4, kelp.height)
    return mesh
  })
  return (time: number, width: number, grotto: boolean, reduced: boolean) => {
    const t = reduced ? 0 : time
    ray.position.set(width * 0.19 - 115 + 20 * Math.sin(t * 0.28), -20)
    ray.setSize(800, 680)
    ray.skew.x = 0.06 * Math.sin(t * 0.32)
    ray.tint = grotto ? 0x66baff : 0xfffbd4
    ray.alpha = (grotto ? 0.19 : 0.3) + 0.06 * Math.sin(t * 0.7)
    sand.position.set(0, 548)
    sand.setSize(width, 350)
    sand.alpha = 0.34 + 0.09 * Math.cos(t * 0.64)
    const { uvs, positions } = sand.geometry
    for (let i = 0; i < positions.length; i += 2) {
      const u = uvs[i],
        v = uvs[i + 1]
      positions[i] = 768 * u + 7 * Math.sin(u * 21 + v * 7 + t * 0.8)
      positions[i + 1] = 160 * v + 3 * Math.sin(v * 17 + t + u * 35)
    }
    sand.geometry.getBuffer('aPosition').update()
    for (const [i, p] of particles.entries()) {
      p.s.position.set(
        p.x * width + 12 * Math.sin(t * (p.air ? 1.4 : 0.4) + i),
        (p.y + 900 - ((t * p.speed) % 900)) % 900,
      )
      p.s.alpha = p.air ? 0.87 : 0.18 + 0.14 * Math.sin(i + t)
    }
    for (const [i, mesh] of plants.entries()) {
      const right = i % 2 === 1
      mesh.texture = frames[Number(grotto)]
      const height = Math.min(width * 0.57, [340, 405, 206, 240][i])
      const inset = height * (i < 2 ? 0.075 : 0.52)
      mesh.position.set(right ? width - inset : inset, 927)
      mesh.scale.set(
        ((right ? -1 : 1) * height) / kelp.height,
        height / kelp.height,
      )
      const { positions, uvs } = mesh.geometry
      for (let j = 0; j < positions.length; j += 2) {
        const v = uvs[j + 1]
        positions[j] =
          (uvs[j] * kelp.width) / 2 +
          kelp.height *
            (1 - v) *
            (0.08 * Math.sin(t * 0.84 + v * 4 + i) +
              0.04 * Math.sin(t * 0.47 + i))
      }
      mesh.geometry.getBuffer('aPosition').update()
    }
  }
}
