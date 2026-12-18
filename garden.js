// Botanical details for the court. Positions are in world metres.
import * as THREE from './vendor/three.js'

const TAU = 2 * Math.PI
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const polar = (a, r, h = 0) => v(Math.cos(a) * r, h, Math.sin(a) * r)
const plus = (p, delta) => p.clone().add(delta)
const tint = (c, strength = 1) => new THREE.Color(c).multiplyScalar(strength)

function randomSequence(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return a + (b - a) * (seed / 4294967296)
  }
}

// Each space contains a whole twig. The margins prevent neighboring leaves
// from leaking into the texture on the smaller mip levels.
function botanicalAtlas() {
  const r = randomSequence(44291)
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const pick = (list) => list[Math.floor(r(0, list.length))]
  function leaf(x, y, a, length, width, colors, bract = false) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    const curve = r(-0.3, 0.3) * width
    const grad = ctx.createLinearGradient(0, 0, 0, -length)
    grad.addColorStop(0, colors[0])
    grad.addColorStop(0.55, pick(colors.slice(1, -1)))
    grad.addColorStop(1, colors.at(-1))
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-width, -0.18 * length, -width * 0.69, -length * 0.68, curve, -length)
    ctx.bezierCurveTo(width * 0.78, -0.73 * length, width, -0.24 * length, 0, 0)
    ctx.fill()
    ctx.fillStyle = bract ? '#e11c4a24' : '#12291733'
    ctx.lineTo(curve, -length)
    ctx.bezierCurveTo(width * 0.78, -0.73 * length, width, -0.24 * length, 0, 0)
    ctx.fill('evenodd')
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(curve * 0.7, -length * 0.86)
    ctx.lineWidth = width * 0.048
    ctx.strokeStyle = '#fffbcb73'
    ctx.stroke()
    ctx.restore()
  }
  const laurel = ['#193921', '#6e9232', '#437630', '#739437', '#a6c951']
  const vine = ['#223b15', '#719537', '#53802f', '#42652b', '#b1c751']
  const fir = ['#112e26', '#315737', '#325738', '#577940', '#8da357']
  const ink = [
    ['#81163c', '#f13c89', '#ec4273', '#d91f63', '#ff84b8'],
    ['#c49a51', '#fffbcd', '#fffde5', '#fffaff', '#fffdf8'],
    ['#9d102e', '#fe4744', '#e62434', '#e92642', '#ff9368'],
  ]
  for (let slot = 0; slot < 8; slot++) {
    ctx.save()
    ctx.translate((slot % 4) * 512, Math.floor(slot / 4) * 512)
    ctx.beginPath()
    ctx.rect(8, 8, 496, 496)
    ctx.clip()
    const fern = slot === 4,
      conifer = slot === 5
    const flowers = [2, 3, 6].indexOf(slot)
    const foliage = conifer ? fir : slot === 0 ? laurel : vine
    const n = fern ? 1 : conifer ? 11 : 5
    for (let j = 0; j < n; j++) {
      const slope = (j - (n - 1) * 0.5) / n
      const ox = 255 + r(-15, 15)
      const dx = slope * (conifer ? 440 : 335)
      const dy = (fern || conifer ? 446 : 380) * (1 - Math.abs(slope) * r(0.5, 1.3))
      ctx.beginPath()
      ctx.moveTo(ox, 497)
      ctx.lineTo(ox + dx, 497 - dy)
      ctx.lineWidth = fern ? 7 : 4
      ctx.strokeStyle = fern ? '#92a44b' : '#6c6635'
      ctx.stroke()
      const steps = fern ? 21 : conifer ? 15 : slot === 7 ? 4 : 6
      for (let i = 0; i < steps; i++) {
        const t = (i + 1) / (steps + 0.3)
        for (const side of [-1, 1]) {
          const a = Math.atan2(dx, dy) + side * (fern ? 1.25 - t * 0.6 : r(0.24, 1.39))
          const size = fern ? 220 * Math.sin(t * 2.9) ** 0.72 : conifer ? r(30, 67) : r(51, 104)
          const w = fern ? 0.089 : conifer ? 0.23 : slot === 0 ? 0.3 : 0.49
          leaf(ox + t * dx, 497 - t * dy, a, size, size * w, foliage)
        }
      }
    }
    if (flowers !== -1) {
      for (let i = 0; i < 25; i++) {
        const a = r(0, TAU),
          d = r(20, 154)
        const x = 256 + Math.cos(a) * d,
          y = 219 + Math.sin(a) * d * 0.88
        const length = r(29, 61)
        for (let k = 0; k < 3; k++) {
          leaf(x, y, a + (k * TAU) / 3, length, length * 0.66, ink[flowers], true)
        }
        ctx.fillStyle = '#ffeb98'
        ctx.beginPath()
        ctx.arc(x, y, length * 0.08, 0, TAU)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.name = 'Citrus, bougainvillea, fern and cypress sprigs'
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

class Batch {
  constructor() {
    this.positions = []
    this.colors = []
    this.indices = []
    this.uvs = []
  }
  point(p, color, u, w) {
    if (u !== undefined) this.uvs.push(u, w)
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(color.r, color.g, color.b)
    return this.positions.length / 3 - 1
  }
  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d)
  }
  addTo(parent, name, props = {}, shadows = true) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    if (this.uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.86,
      ...props,
    })
    const mesh = new THREE.Mesh(g, material)
    mesh.name = name
    mesh.castShadow = shadows
    mesh.receiveShadow = true
    parent.add(mesh)
  }
}

export function buildGarden(layers) {
  const r = randomSequence(17493)
  const pick = (list) => list[Math.floor(r(0, list.length))]
  const stone = new Batch(),
    bronze = new Batch(),
    wood = new Batch()
  const leaves = new Batch(),
    flowers = new Batch(),
    sprays = new Batch()
  const pads = new Batch(),
    lotus = new Batch()
  const ball = new THREE.IcosahedronGeometry(1, 0).attributes.position
  const ivory = 0xe7d7b8,
    ochre = 0xc49749,
    soil = 0x382818
  const greens = [0x527b28, 0x688d39, 0x386c33, 0x4c7838, 0x698735]

  function oval(batch, p, sx, sy, sz, c) {
    const start = batch.positions.length / 3
    for (let i = 0; i < ball.count; i++) {
      const y = ball.getY(i)
      batch.point(plus(p, v(ball.getX(i) * sx, y * sy, ball.getZ(i) * sz)), tint(c, 0.92 + 0.45 * y))
      batch.indices.push(start + i)
    }
  }

  function cane(p, q, rad, end, c, sides = 5, batch = wood) {
    const axis = q.clone().sub(p).normalize()
    const u = axis
      .clone()
      .cross(Math.abs(axis.y) < 0.8 ? v(0, 1, 0) : v(1, 0, 0))
      .normalize()
    const w = axis.clone().cross(u)
    let start
    for (let i = 0; i < sides; i++) {
      const a = (i * TAU) / sides
      const offset = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a))
      const k = batch.point(p.clone().addScaledVector(offset, rad), tint(c, 0.82))
      batch.point(q.clone().addScaledVector(offset, end), tint(c, 1.12))
      if (!i) start = k
      const b = i === sides - 1 ? start : k + 2
      batch.quad(k, b, b + 1, k + 1)
    }
  }

  // A shallow bend breaks up the silhouette and catches light on one side.
  function spray(p, a, len, width, rise, slot, light = 1) {
    const base = polar(a + Math.PI / 2, width * 0.5)
    const u = (slot % 4) / 4,
      w = slot > 3 ? 0 : 0.5
    for (let i = 0; i <= 2; i++) {
      const t = i * 0.5
      const q = plus(p, polar(a, len * t, t * rise + Math.sin(t * Math.PI) * len * 0.24))
      const shade = tint(0xffffff, light * (0.53 + t * 0.7))
      const k = sprays.point(q.clone().sub(base), shade, u, w + 0.5 * t)
      sprays.point(q.clone().add(base), shade, u + 0.25, w + 0.5 * t)
      if (i) sprays.quad(k - 2, k - 1, k + 1, k)
    }
  }

  function blade(batch, p, a, len, halfWidth, height, arch, c, petal = false) {
    const edge = polar(a + Math.PI * 0.5, halfWidth)
    const q = plus(p, polar(a, len * 0.52, height * 0.46 + arch))
    const ridge = plus(q, v(0, (petal ? -0.3 : 0.26) * halfWidth, 0))
    const k = batch.point(p, tint(c, petal ? 0.77 : 0.23))
    batch.point(q.clone().add(edge), tint(c, 0.86))
    batch.point(ridge, tint(c, 1.18))
    batch.point(q.clone().sub(edge), tint(c, 0.75))
    batch.point(
      plus(p, polar(a, len, height)),
      petal ? tint(c).lerp(tint(0xfff2cd), 0.32) : tint(c, 1.13),
    )
    batch.indices.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 1, k + 4, k + 2, k + 2, k + 4, k + 3)
  }

  // Recessed bases, gilt fillets and a projecting lip.
  function planter(x, z, width, length, h, round = false) {
    const n = round ? 12 : 4
    const profile = round
      ? [
          [0, 0.63, ivory],
          [0.08, 0.65, ochre],
          [0.13, 0.63, ivory],
          [0.2, 0.51, ivory],
          [0.67, 1, ivory],
          [0.81, 1, ochre],
          [0.85, 0.93, ivory],
          [0.92, 1.08, ivory],
          [1, 1.08, ochre],
          [1, 0.9, ivory],
          [0.91, 0.9, soil],
          [0.91, 0, soil],
        ]
      : [
          [0, -0.065, ivory],
          [0.13, -0.065, ochre],
          [0.18, -0.11, ivory],
          [0.76, -0.065, ochre],
          [0.807, -0.065, ivory],
          [0.91, 0, ivory],
          [1, 0, ochre],
          [1, -0.029, ivory],
          [1, -0.087, ivory],
          [0.86, -0.087, soil],
          [0.86, -width / 2, soil],
        ]
    function ring(i, level) {
      const [y, d] = profile[level]
      return round
        ? plus(v(x, y * h, z), polar((i * TAU) / n, (d * width) / 2))
        : v(
            x + (i === 0 || i === 3 ? -1 : 1) * (width / 2 + d),
            y * h,
            z + (i < 2 ? -1 : 1) * (length / 2 + d),
          )
    }
    for (let j = 0; j < profile.length - 1; j++) {
      const c = profile[j][2]
      const group = c === ochre ? bronze : stone
      const lower = tint(c, j < 2 ? 0.57 : 0.85)
      const upper = tint(c, j < 2 ? 0.85 : 1)
      for (let i = 0; i < n; i++) {
        const ii = (i + 1) % n
        group.quad(
          group.point(ring(i, j), lower),
          group.point(ring(i, j + 1), upper),
          group.point(ring(ii, j + 1), upper),
          group.point(ring(ii, j), lower),
        )
      }
    }
    if (!round) {
      for (const side of [-1, 1]) {
        for (let i = -3; i <= 3; i++) {
          const p = v(x + side * (width / 2 - 0.085), 0.48 * h, z + (i * (length - 0.8)) / 6)
          for (let k = 0; k < 8; k++) {
            const point = (a, d) =>
              plus(p, v(side * d * Math.cos(a) * 0.077, d * Math.cos(a), d * Math.sin(a)))
            const a = ((k + 0.5) * TAU) / 8
            const b = a + TAU / 8
            const g = 0.19 * h
            const j = bronze.point(plus(p, v(side * 0.017, 0, 0)), tint(ochre, 1.2))
            bronze.point(point(a, g * 0.56), tint(ochre, 0.76))
            bronze.point(point((a + b) / 2, g), tint(ochre))
            bronze.point(point(b, g * 0.56), tint(ochre, 0.76))
            bronze.quad(j, j + 1, j + 2, j + 3)
          }
        }
      }
    }
  }

  function rosette(p, size, fern = false) {
    const start = r(0, TAU)
    for (let j = 0; j < 10; j++) {
      const a = start + j * 2.4
      const length = size * r(0.73, 1.22)
      const spread = length * (1 - j * 0.067)
      const rise = length * (j / 8 - 0.27)
      if (fern || j % 4 === 0) {
        spray(p, a, spread, length * r(0.56, 0.86), rise, j % 3 ? 4 : 7, r(0.66, 1.19))
      } else {
        blade(leaves, p, a, spread, length * r(0.12, 0.2), rise, length * 0.34, pick(greens))
      }
    }
  }

  function flowerStem(p, height, color) {
    const q = plus(p, polar(r(0, TAU), r(0.04, 0.2), height))
    cane(p, q, 0.012, 0.008, 0x657436, 3)
    for (let j = 0; j < 3; j++) {
      blade(leaves, p.clone().lerp(q, 0.28 + j * 0.17), r(0, TAU), 0.13, 0.043, 0.2, 0.04, pick(greens))
    }
    const scale = r(0.79, 1.28)
    const a = r(0, TAU)
    for (let j = 0; j < 8; j++) {
      const size = scale * (j > 4 ? 0.076 : 0.118)
      blade(flowers, q, a + j * 2.4, size, 0.47 * size, scale * r(0.08, 0.17), 0.026, color, true)
    }
    oval(flowers, plus(q, v(0, 0.117 * scale, 0)), 0.035, 0.071, 0.035, 0xffb735)
  }

  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      for (const z of [6.46, 12]) {
        const x = side * 4.41
        const length = z === 12 ? 4.14 : 3.45
        planter(x, z * end, 0.93, length, 0.56)
        const petals = z === 12 ? [0xee3947, 0xfb6241, 0xffdc99] : [0xf04379, 0xffefce, 0xdb224e]
        for (let i = 0; i < 24; i++) {
          const p = v(
            x + (i % 2 ? 1 : -1) * r(0.13, 0.32),
            0.54,
            z * end + ((i + 0.4) / 24 - 0.5) * (length - 0.3),
          )
          rosette(p, r(0.32, 0.61), i % 5 === 1)
          if (i % 2) flowerStem(p, r(0.38, 0.74), pick(petals))
        }
        for (let i = 0; i < 13; i++) {
          const p = v(x, 0.58, z * end + (i / 12 - 0.5) * (length - 0.48))
          spray(p, r(0, TAU), 0.34, 0.56, r(0.26, 0.53), pick([3, 6, 7]))
        }
      }
      const x = side * 4.45,
        z = end * 16.92
      planter(x, z, 0.91, 0, 0.81, true)
      const base = v(x, 0.79, z)
      rosette(base, 0.83, true)
      rosette(base, 0.77)
      for (let i = 0; i < 6; i++) flowerStem(base, r(0.64, 0.86), 0xfff5ca)
    }
  }

  function cypress(p, h, width) {
    const levels = [0.41, 0.84, 1, 1.01, 0.93, 0.81, 0.72, 0.58, 0.39, 0.22, 0.08]
    const foot = plus(p, v(0, h * 0.11, 0))
    cane(p, foot, 0.126, 0.094, 0x4c3b23, 7)
    const lean = r(-0.038, 0.038) * h
    for (let i = 0; i < levels.length; i++) {
      const t = i / levels.length
      const center = plus(foot, v(lean * t * t, t * h * 0.84, 0))
      const radius = width * levels[i]
      for (let j = 0; j < 10; j++) {
        const a = (j * TAU) / 10 + 0.21 * i
        const q = plus(center, polar(a, radius * r(0.76, 0.97)))
        const k = leaves.point(q, tint(pick([0x24432d, 0x24442d, 0x355430]), 0.71 + t * 0.51))
        if (i) {
          const next = j === 9 ? k - 9 : k + 1
          leaves.quad(k - 10, k, next, next - 10)
        }
        spray(
          plus(center, polar(a, radius * 0.56, -h * 0.052)),
          a,
          radius * r(0.35, 0.73),
          radius * r(0.72, 1.06) + 0.075,
          h * r(0.16, 0.23),
          5,
          r(0.53, 0.85) + 0.24 * t,
        )
      }
    }
  }

  function citrus(p) {
    const phase = r(0, TAU)
    const trunk = plus(p, polar(phase, 0.13, 1.06))
    const fork = plus(trunk, polar(phase + 2.7, 0.19, 0.51))
    cane(p, trunk, 0.155, 0.122, 0x725336, 9)
    cane(trunk, fork, 0.125, 0.097, 0x705033, 8)
    for (let j = 0; j < 9; j++) {
      const a = phase + j * 2.4
      const inner = j >= 6
      const start = j % 3 === 1 ? fork : trunk
      const bend = plus(start, polar(a, inner ? 0.31 : 0.59, r(0.24, 0.59)))
      const q = plus(p, polar(a, inner ? 0.47 : r(0.78, 1.13), r(2.01, 2.52) + (inner ? 0.74 : 0)))
      cane(start, bend, 0.074, 0.05, 0x62452e)
      cane(bend, q, 0.051, 0.023, 0x684e32)
      oval(leaves, q, 0.62, 0.53, 0.61, 0x284823)
      for (let i = 0; i < 46; i++) {
        const angle = i * 2.4
        const y = r(-0.98, 0.98),
          lateral = Math.sqrt(1 - y * y)
        const pos = plus(q, polar(angle, lateral * 0.38, y * 0.31))
        const len = r(0.51, 0.89)
        spray(pos, angle, lateral * len, r(0.55, 0.89), len * y, 0, r(0.49, 0.95) + y * 0.19)
      }
      for (let i = 0; i < 4; i++) {
        const d = r(0.07, 0.101)
        const fruit = plus(q, polar(a + r(-1.4, 1.4), r(0.69, 0.88), r(-0.49, 0.1)))
        oval(flowers, fruit, d, d * 0.97, d, pick([0xf69517, 0xffb617, 0xe6720c]))
      }
    }
  }

  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      for (const z of [6, 12, 18]) {
        const x = 11.45 * side,
          center = end * z
        planter(x, center, 2.18, 4.91, 0.46)
        const p = v(x, 0.41, center)
        if (z === 12) {
          cypress(p, r(4.78, 5.19), 0.83)
          for (const s of [-1, 1]) cypress(plus(p, v(0, 0, 1.52 * s)), r(2.84, 3.54), 0.56)
        } else {
          citrus(p)
        }
        for (let i = 0; i < 24; i++) {
          const q = plus(p, v((i % 2 ? -1 : 1) * r(0.31, 0.89), 0.06, (i / 24 - 0.5) * 4.31))
          rosette(q, r(0.54, 0.92), i % 2)
          spray(q, i % 2 ? Math.PI : 0, r(0.24, 0.61), 0.87, r(0.28, 0.68), pick([2, 3, 7]))
        }
      }
    }
  }

  function climber(x, z, color) {
    const side = Math.sign(x) * (Math.abs(x) > 10 ? -1 : 1)
    const phase = side === 1 ? 0 : Math.PI
    const direction = r() > 0.5 ? 1 : -1
    const turn = direction * r(2.13, 2.97)
    const start = v(x + side * 0.98, 0.55, z)
    planter(start.x, z, 0.54, 0, 0.59, true)
    rosette(start, 0.42)
    let prev = start
    for (let j = 1; j <= 32; j++) {
      const y = 0.55 + (4.79 * j) / 32
      const a = phase + Math.max(0, y - 1.13) * turn
      const radius =
        y < 1.18
          ? 0.97 - (y - 0.55) * 0.49
          : y < 1.4
            ? 0.52
            : y < 4.62
              ? 0.425 - 0.014 * (y - 1.35)
              : Math.min(0.85, 0.4 + (y - 4.6) * 0.82)
      const q = plus(v(x, y, z), polar(a, radius))
      cane(prev, q, 0.057 - j * 0.0011, 0.056 - j * 0.0011, 0x65412b)
      for (let t = 0; t < 3; t++) {
        const s = a + r(-1.24, 1.24)
        const d = r(0.31, 0.51) * (y > 4 ? 1.23 : 1)
        const blooming = Math.sin(1.71 * y + z) > -0.36 || y > 3.95
        spray(
          q,
          s,
          d,
          d * r(0.84, 1.25),
          r(-0.38, 0.31),
          blooming && r() < 0.43 ? color : 1,
          r(0.68, 1.12),
        )
        blade(leaves, q, s, d * 0.64, 0.078, r(-0.13, 0.13), 0.06, pick(greens))
      }
      prev = q
    }
    // Crooked woody arms reach out over the arches before trailing down.
    for (let arm = 0; arm < 7; arm++) {
      const a = (arm * TAU) / 7 + r(-0.23, 0.23)
      const drop = r(0.56, 2.06),
        reach = r(0.49, 1.18)
      let q = plus(v(x, 5.29, z), polar(a, 0.41))
      for (let j = 1; j <= 9; j++) {
        const t = j / 9
        const angle = a + Math.sin(4 * t) * 0.15
        const dist = 0.4 + reach * (1 - (1 - t) ** 4)
        const tip = plus(
          v(x, 5.29, z),
          polar(angle, dist, Math.sin(t * Math.PI * 1.5) * 0.16 - drop * t * t),
        )
        cane(q, tip, 0.026 * (1.1 - t), 0.024 * (1.1 - t), 0x634628, 3)
        const size = r(0.46, 0.76) * (1 - t * 0.51)
        for (const s of [-1, 1]) {
          spray(
            tip,
            angle + s * r(0.41, 1.64),
            size * 0.59,
            size * 1.05,
            -size * r(0.45, 1.13),
            r() < 0.56 ? color : 1,
            r(0.77, 1.21),
          )
        }
        q = tip
      }
    }
  }

  for (const side of [-1, 1]) {
    climber(4.5 * side, 9, side < 0 ? 2 : 6)
    climber(4.5 * side, -9, side < 0 ? 6 : 2)
    climber(4.5 * side, 3 * side, 3)
    climber(13.5 * side, 15, 6)
    climber(13.5 * side, -15, 2)
    climber(13.5 * side, -3 * side, 3)
  }

  function waterLeaf(p, radius) {
    const phase = r(0, TAU),
      shade = pick([0x527d40, 0x4c824e, 0x799337, 0x43764f])
    const mid = pads.point(p, tint(shade, 0.53))
    for (let i = 0; i <= 16; i++) {
      const angle = phase + ((TAU - 0.33) * i) / 16
      const k = pads.point(plus(p, polar(angle, radius * 0.58, 0.008)), tint(shade, i % 2 ? 1.17 : 0.92))
      pads.point(plus(p, polar(angle, radius * r(0.966, 1.03), r(0.002, 0.023))), tint(shade, 0.75))
      if (i) {
        pads.indices.push(mid, k, k - 2)
        pads.quad(k - 2, k, k + 1, k - 1)
      }
    }
  }

  function blossom(p, scale) {
    const root = plus(p, v(0, scale * 0.106, 0))
    cane(p, root, 0.018, 0.012, 0x598136, 6, lotus)
    for (let row = 0; row < 3; row++) {
      const n = 10 - row * 2
      for (let j = 0; j < n; j++) {
        const a = (j * TAU) / n + row * 1.7
        const length = scale * r(0.237, 0.285) * (1 - row * 0.28)
        const height = scale * (r(0.069, 0.141) + row * 0.074)
        const edge = polar(a + Math.PI / 2, scale * (0.071 - row * 0.009))
        const base = lotus.point(root, tint(0xffca94))
        const c = pick([0xff8dab, 0xff98c0, 0xffcad6, 0xffaecb])
        for (let i = 1; i <= 2; i++) {
          const t = i * 0.344
          const b = plus(root, polar(a, length * t, height * (Math.sin(t * 1.48) - 0.12)))
          const k = lotus.point(b.clone().sub(edge), tint(c, 0.87))
          lotus.point(plus(b, v(0, scale * 0.025, 0)), tint(i === 1 ? 0xffede0 : c))
          lotus.point(b.clone().add(edge), tint(c, 0.87))
          if (i === 1) lotus.indices.push(base, k + 1, k, base, k + 2, k + 1)
          else {
            lotus.quad(k - 3, k - 2, k + 1, k)
            lotus.quad(k - 2, k - 1, k + 2, k + 1)
          }
        }
        const k = lotus.point(plus(root, polar(a, length, height)), tint(0xf44987))
        lotus.indices.push(k - 3, k - 2, k, k - 2, k - 1, k)
      }
    }
    oval(lotus, plus(root, v(0, 0.127 * scale, 0)), scale * 0.076, scale * 0.082, scale * 0.076, 0xffb821)
  }

  function flotilla(x, z) {
    const p = v(x, 0.117, z)
    const phase = r(0, TAU)
    for (let j = 0; j < 8; j++) {
      const a = phase + (j * TAU) / 8
      const radius = r(0.139, 0.255)
      const q = plus(p, polar(a, r(0.39, 0.66), 0.0018 * j))
      waterLeaf(q, radius)
    }
    waterLeaf(p, 0.26)
    blossom(p, r(0.83, 1.16))
    if (r() < 0.42) blossom(plus(p, polar(phase + 1.57, 0.48)), 0.71)
  }

  for (const end of [-1, 1]) {
    for (const [x, z] of [
      [-2.41, 5.85],
      [2.28, 7.4],
      [-2.26, 10.25],
      [2.34, 12.6],
      [-2.08, 14.31],
      [1.82, 16.36],
    ]) {
      flotilla(x * end, z * end)
    }
  }

  stone.addTo(layers.garden, 'Carved garden beds and urns')
  bronze.addTo(layers.garden, 'Gilt rosettes and mouldings', { metalness: 0.43, roughness: 0.35 })
  wood.addTo(layers.garden, 'Trunks, stems and creepers')
  leaves.addTo(layers.garden, 'Evergreen foliage')
  flowers.addTo(layers.garden, 'Canna flowers and oranges', { roughness: 0.59 })
  sprays.addTo(layers.garden, 'Layered branches and pendulous blossoms', {
    map: botanicalAtlas(),
    alphaTest: 0.44,
    shadowSide: THREE.DoubleSide,
  })
  pads.addTo(layers.water, 'Floating lily leaves', { roughness: 0.43 }, false)
  lotus.addTo(layers.water, 'Lotuses in bloom', { roughness: 0.66 })
}
