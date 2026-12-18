import * as THREE from './vendor/three.js'

const TAU = Math.PI * 2
const { sin, cos, abs, PI, max, min } = Math
const point = (x, y, z) => new THREE.Vector3(x, y, z)
const polar = (r, a, y, x = 0, z = 0) => point(x + r * cos(a), y, z + r * sin(a))
const mix = (a, b, t) => a.clone().lerp(b, t)
const interval = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, (i * TAU) / n))

// Keep a single indexed batch for each surface finish. Profiles and strips
// share vertices around curved surfaces, with breaks at changes of material.
class Surface {
  constructor(group, name, material, cast = true) {
    this.group = group
    this.name = name
    this.material = material
    this.cast = cast
    this.xyz = []
    this.index = []
    this.uv = []
    this.rgb = []
  }
  vertex(p, u = 0, v = 0, tint) {
    this.xyz.push(p.x, p.y, p.z)
    if (this.material.map) this.uv.push(u, v)
    if (this.material.vertexColors) {
      const c = new THREE.Color(tint)
      this.rgb.push(c.r, c.g, c.b)
    }
    return this.xyz.length / 3 - 1
  }
  face(a, b, c, d, tint, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const i = this.vertex(a, u0, v0, tint)
    this.vertex(b, u1, v0, tint)
    this.vertex(c, u1, v1, tint)
    this.vertex(d, u0, v1, tint)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  strip(lo, hi, closed = true) {
    const n = lo.length
    for (let k = 0; k < n - (closed ? 0 : 1); k++) {
      const j = (k + 1) % n
      this.index.push(lo[k], hi[k], hi[j], lo[k], hi[j], lo[j])
    }
  }
  lathe(x, z, profile, n = 16, phase = 0) {
    let prev
    for (const [y, r, lobes = 0, relief = 0] of profile) {
      const next = interval(n, (k, a) =>
        this.vertex(polar(r + cos(a * lobes) * relief, a + phase, y, x, z)),
      )
      if (prev) this.strip(prev, next)
      prev = next
    }
  }
  // Uncapped connecting members are sunk into the adjoining rails or hubs.
  bar(a, b, radius, n = 4, endRadius = radius) {
    const axis = b.clone().sub(a).normalize()
    const u = axis
      .clone()
      .cross(abs(axis.y) > 0.98 ? point(1, 0, 0) : point(0, 1, 0))
      .normalize()
    const v = axis.clone().cross(u)
    const offsets = interval(n, (i, t) =>
      u
        .clone()
        .multiplyScalar(cos(t + PI / n))
        .addScaledVector(v, sin(t + PI / n)),
    )
    if (n === 4) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        this.face(
          a.clone().addScaledVector(offsets[i], radius),
          a.clone().addScaledVector(offsets[j], radius),
          b.clone().addScaledVector(offsets[j], endRadius),
          b.clone().addScaledVector(offsets[i], endRadius),
        )
      }
    } else {
      this.strip(
        offsets.map((o) => this.vertex(b.clone().addScaledVector(o, endRadius))),
        offsets.map((o) => this.vertex(a.clone().addScaledVector(o, radius))),
      )
    }
  }
  finish() {
    if (!this.index.length) return
    const g = new THREE.BufferGeometry()
    const attr = (name, values, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(values, n))
    attr('position', this.xyz, 3)
    if (this.uv.length) attr('uv', this.uv, 2)
    if (this.rgb.length) attr('color', this.rgb, 3)
    g.setIndex(this.index)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, this.material)
    mesh.name = this.name
    mesh.castShadow = this.cast
    mesh.receiveShadow = !this.material.transparent && !this.material.isMeshBasicMaterial
    this.group.add(mesh)
  }
}

// Hand-drawn ornaments share a lotus motif on the brocade, plinths and spandrels.
function ornament(kind) {
  if (typeof document === 'undefined') return null
  const textile = kind === 'silk',
    arch = kind === 'arch'
  const canvas = document.createElement('canvas')
  canvas.width = arch ? 1536 : 512
  canvas.height = textile ? 1280 : arch ? 768 : 512
  const ctx = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  const ink = textile ? '#eaba63' : '#b98a48'
  const pale = textile ? '#ffeca5' : '#fbefd0'
  const teal = textile ? '#156366' : '#34817b'
  const ground = ctx.createLinearGradient(0, 0, w, h)
  ground.addColorStop(0, textile ? '#074241' : '#faf2df')
  ground.addColorStop(0.53, textile ? '#126261' : '#fffdf4')
  ground.addColorStop(1, textile ? '#063939' : '#f4e9d4')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, w, h)
  function line(color, width, draw, fill) {
    ctx.beginPath()
    draw()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function flower(x, y, r, rich) {
    ctx.save()
    ctx.translate(x, y)
    for (let i = 0; i < 12; i++) {
      ctx.rotate(PI / 6)
      line(
        ink,
        r * 0.026,
        () => {
          ctx.moveTo(0, -r * 0.12)
          ctx.bezierCurveTo(-r * 0.21, -r * 0.45, -r * 0.22, -r * 0.72, 0, -r)
          ctx.bezierCurveTo(r * 0.22, -r * 0.72, r * 0.21, -r * 0.45, 0, -r * 0.12)
        },
        rich ? (i % 2 ? teal : pale) : null,
      )
      line(ink, r * 0.021, () => {
        ctx.moveTo(0, -r * 0.32)
        ctx.lineTo(0, -r * 0.78)
      })
    }
    line(ink, r * 0.05, () => ctx.arc(0, 0, r * 0.19, 0, TAU), rich ? '#d58658' : pale)
    ctx.restore()
  }
  if (arch) {
    for (const sign of [1, -1]) {
      ctx.save()
      if (sign < 0) {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      flower(151, 156, 95, true)
      for (let i = 0; i < 2; i++) {
        line(ink, 2.6, () => {
          ctx.moveTo(33, 485)
          ctx.bezierCurveTo(150, 213, 10, 306, 30, 105)
          ctx.quadraticCurveTo(53, 35, 116, 31)
          ctx.quadraticCurveTo(244, 20, 310, 79)
          ctx.bezierCurveTo(323, 97, 296, 131, 279, 104)
        })
        ctx.transform(0, 1, 1, 0, 0, 0)
      }
      for (let i = 0; i < 10; i++) {
        flower(56 + i * 38, 43 + sin(i * 0.6) * 14, 12, false)
        flower(42 + sin(i * 0.6) * 14, 56 + i * 38, 12, false)
      }
      ctx.restore()
    }
  } else {
    for (const m of [12, 22, 49, 56]) {
      line(m === 22 ? pale : ink, m === 22 ? 5 : 3, () => ctx.rect(m, m, w - 2 * m, h - 2 * m))
    }
    for (const x of [35, w - 35])
      for (let y = 34; y < h - 20; y += 24) line(ink, 2, () => ctx.rect(x - 4, y - 4, 8, 8), ink)
    if (textile) {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 16; j++) flower(96 + 80 * i, 84 + j * 74, 17, false)
    }
    const cy = textile ? 583 : 256
    ctx.save()
    ctx.translate(w / 2, cy)
    line(
      ink,
      5,
      () => {
        for (let i = 0; i < 16; i++) {
          const a = (i * PI) / 8
          const r = i % 2 ? 154 : 193
          ctx.lineTo(cos(a) * r, sin(a) * r * (textile ? 1.52 : 1))
        }
        ctx.closePath()
      },
      textile ? '#083e40' : '#fff6df',
    )
    line(ink, 5, () => ctx.arc(0, 0, 135, 0, TAU))
    line(ink, 2, () => ctx.arc(0, 0, 143, 0, TAU))
    flower(0, 0, 124, true)
    ctx.restore()
    if (textile) for (const y of [206, 961]) flower(w / 2, y, 69, true)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function buildArchitecture(layers) {
  const batches = []
  const finish = (group, name, color, options = {}, cast = true) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      side: THREE.DoubleSide,
      roughness: 0.76,
      ...options,
    })
    const batch = new Surface(group, name, mat, cast)
    batches.push(batch)
    return batch
  }
  const gilt = { metalness: 0.42, roughness: 0.29, emissive: 0x533007, emissiveIntensity: 0.33 }
  const marble = finish(layers.structure, 'Ivory columns', 0xfff5df)
  const cut = finish(layers.structure, 'Chamfered mouldings', 0xf1dfbd)
  const relief = finish(layers.structure, 'Lotus inlay', 0xffffff, { map: ornament('stone') })
  const spandrel = finish(layers.structure, 'Flowered spandrels', 0xffffff, { map: ornament('arch') })
  const gold = finish(layers.details, 'Water gilding', 0xffc468, gilt)
  const blue = finish(layers.details, 'Malachite inlay', 0x1d7472, { roughness: 0.39 })
  const silk = finish(layers.details, 'Embroidered silk', 0xffffff, {
    map: ornament('silk'),
    roughness: 0.97,
  })
  const roofGold = finish(layers.roof, 'Dome ribs', 0xf9be64, gilt)
  const bronze = finish(layers.roof, 'Glazing bars', 0x916035, { metalness: 0.22, roughness: 0.52 })
  const frame = finish(layers.roof, 'Cream enamel', 0xfce8bf, { roughness: 0.5 })
  const glazing = (name, opacity) => {
    const glass = new Surface(
      layers.roof,
      name,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        forceSinglePass: true,
      }),
      false,
    )
    batches.push(glass)
    return glass
  }
  const glass = glazing('Sky glass', 0.13)
  const jewel = glazing('Jewel glass', 0.69)
  const brass = finish(layers.lamps, 'Chandelier brass', 0xffc564, gilt)
  const bulbs = new Surface(
    layers.lamps,
    'Opaline pendants',
    new THREE.MeshBasicMaterial({ color: 0xfff2bb, side: THREE.DoubleSide }),
    false,
  )
  batches.push(bulbs)

  // Square mouldings with clipped corners catch glancing light from the roof.
  function square(m, x, z, profile) {
    const ring = (y, r) => {
      const c = r - 0.069
      return [
        [r, c],
        [c, r],
        [-c, r],
        [-r, c],
        [-r, -c],
        [-c, -r],
        [c, -r],
        [r, -c],
      ].map(([dx, dz]) => point(x + dx, y, z + dz))
    }
    let prev
    for (const [y, r] of profile) {
      const pts = ring(y, r)
      if (prev)
        for (let k = 0; k < 8; k++) {
          const j = (k + 1) % 8
          m.face(prev[j], prev[k], pts[k], pts[j])
        }
      prev = pts
    }
  }
  function pillar(x, z) {
    const box = (m, ...profile) => square(m, x, z, profile)
    const turn = (m, p, n) => m.lathe(x, z, p, n)
    box(cut, [0, 0.675], [0.125, 0.675], [0.183, 0.62], [0.215, 0.62], [0.28, 0.533])
    box(gold, [0.182, 0.623], [0.215, 0.623])
    box(marble, [0.28, 0.533], [0.861, 0.533])
    box(cut, [0.86, 0.533], [0.935, 0.6], [0.99, 0.6], [1.035, 0.52], [1.035, 0.38])
    box(gold, [0.92, 0.593], [0.937, 0.61], [0.967, 0.61])
    for (let side = 0; side < 4; side++) {
      const a = (side * PI) / 2,
        local = (u, y) => point(x + 0.536 * cos(a) + u * sin(a), y, z + 0.536 * sin(a) - u * cos(a))
      relief.face(local(-0.294, 0.28), local(0.294, 0.28), local(0.294, 0.862), local(-0.294, 0.862))
    }
    turn(
      marble,
      [
        [1.033, 0.492],
        [1.102, 0.492],
        [1.164, 0.407],
        [1.206, 0.434],
        [1.269, 0.374],
      ],
      20,
    )
    turn(
      gold,
      [
        [1.246, 0.394],
        [1.28, 0.408],
        [1.36, 0.38],
        [1.391, 0.349],
      ],
      24,
    )
    // Alternating radii form shallow concave flutes that run up a tapered shaft.
    turn(
      marble,
      [
        [1.35, 0.361, 12, 0.016],
        [2.4, 0.352, 12, 0.018],
        [4.57, 0.312, 12, 0.015],
      ],
      48,
    )
    turn(
      gold,
      [
        [1.47, 0.38],
        [1.5, 0.38],
      ],
      24,
    )
    turn(
      gold,
      [
        [4.39, 0.337],
        [4.43, 0.337],
        [4.45, 0.318],
        [4.518, 0.366],
        [4.59, 0.367],
      ],
      24,
    )
    turn(
      marble,
      [
        [4.57, 0.354],
        [4.68, 0.361, 12, 0.02],
        [4.915, 0.51, 12, 0.071],
        [4.995, 0.48],
      ],
      24,
    )
    turn(
      gold,
      [
        [4.956, 0.499],
        [4.996, 0.531],
        [5.041, 0.53],
      ],
      20,
    )
    box(cut, [5.04, 0.326], [5.04, 0.489], [5.121, 0.568], [5.245, 0.568], [5.283, 0.481])
    box(gold, [5.115, 0.575], [5.15, 0.575])
  }
  const rows = [-13.5, -4.5, 4.5, 13.5]
  const bays = [-21, -15, -9, -3, 3, 9, 15, 21]
  for (const x of rows) for (const z of bays) pillar(x, z)

  function arcade(x, z, span, across) {
    const local = across ? (u, y, v) => point(x + u, y, z + v) : (u, y, v) => point(x - v, y, z + u)
    const lobes = across ? 12 : 10
    const steps = lobes * 5
    const half = span / 2,
      apex = 8.245,
      spring = 5.28
    function rim(i, d, depth) {
      const a = (PI * i) / steps
      const swell = d > 0.3 ? 0 : 0.156 * Math.pow(max(0, sin(((i % 5) * PI) / 5)), 0.75)
      const height = 1.985 + 0.451 * (1 - abs(cos(a))) ** 2
      return local(-cos(a) * (half - 0.405 + swell + d), spring + (height + swell + d) * sin(a), depth)
    }
    for (const side of [-1, 1]) {
      const layers = [
        [0, 0.315],
        [0.055, 0.315],
        [0.115, 0.264],
        [0.148, 0.264],
        [0.36, 0.227],
      ]
      const materials = [gold, cut, gold, marble]
      for (let i = 0; i < steps; i++) {
        const edge = (k, m) => rim(k, layers[m][0], side * layers[m][1])
        for (let j = 0; j < 4; j++)
          materials[j].face(edge(i, j), edge(i + 1, j), edge(i + 1, j + 1), edge(i, j + 1))
        const p = edge(i, 4),
          q = edge(i + 1, 4)
        const top = (r) => point(r.x, apex, r.z)
        const uv = (r) => [(across ? r.x - x : r.z - z) / span + 0.5, (r.y - spring) / (apex - spring)]
        spandrel.face(p, q, top(q), top(p), null, ...uv(p), uv(q)[0], 1)
      }
      // Squared shoulders fill the small gaps between adjacent cusped bays.
      for (const sign of [-1, 1]) {
        const a = sign * (half - 0.045),
          b = sign * half
        const p = (u, y) => local(u, y, side * 0.227)
        spandrel.face(
          p(a, spring),
          p(b, spring),
          p(b, apex),
          p(a, apex),
          null,
          a / span + 0.5,
          0,
          b / span + 0.5,
          1,
        )
      }
    }
    for (let i = 0; i < steps; i++)
      cut.face(rim(i, 0, -0.315), rim(i + 1, 0, -0.315), rim(i + 1, 0, 0.315), rim(i, 0, 0.315))
    const rail = (mat, y, h, depth) => {
      const p = (u, v) => local(u, y, v)
      const q = (u, v) => local(u, y + h, v)
      for (const sign of [-1, 1])
        mat.face(
          p(-half, depth * sign),
          p(half, depth * sign),
          q(half, depth * sign),
          q(-half, depth * sign),
        )
      mat.face(q(-half, -depth), q(-half, depth), q(half, depth), q(half, -depth))
      mat.face(p(-half, -depth), p(-half, depth), p(half, depth), p(half, -depth))
    }
    rail(gold, 8.094, 0.034, 0.255)
    rail(blue, 8.15, 0.085, 0.252)
    rail(cut, 8.232, 0.105, 0.322)
    rail(gold, 8.306, 0.038, 0.33)
  }
  for (const x of rows) for (let i = 1; i < bays.length; i++) arcade(x, bays[i] - 3, 6, false)
  for (const z of [-21, -9, 9, 21]) for (const x of [-9, 0, 9]) arcade(x, z, 9, true)

  // Return the exposed arch ends into square piers at the outer elevations.
  for (const x of rows)
    for (const z of [-21, -9, 9, 21]) {
      if (abs(x) < 13 && abs(z) < 21) continue
      square(cut, x, z, [
        [5.28, 0.25],
        [8.15, 0.25],
      ])
      square(blue, x, z, [
        [8.15, 0.259],
        [8.239, 0.259],
      ])
      square(cut, x, z, [
        [8.23, 0.326],
        [8.306, 0.326],
      ])
      square(gold, x, z, [
        [8.306, 0.334],
        [8.344, 0.334],
        [8.344, 0.074],
      ])
    }

  function banner(x, z, side) {
    const top = 5.74
    const fixed = (u, y) => point(x + side * 0.13, y, z + side * u)
    const drape = (u, v) => {
      const p = fixed(1.22 * (u - 0.5), top - 0.035 - v * (2.39 + 0.44 * (1 - abs(2 * u - 1))))
      p.x += side * (0.059 * sin(TAU * (4 * u + v * 0.13)) + 0.174 * sin(v * PI) + 0.07 * sin(PI * u) * v)
      return p
    }
    gold.bar(fixed(-0.88, top), fixed(0.88, top), 0.041, 8)
    for (const sign of [-1, 1]) {
      gold.bar(fixed(sign * 0.548, top), fixed(sign * 0.548, 7.95), 0.015)
      const p = fixed(sign * 0.88, top)
      gold.lathe(
        p.x,
        p.z,
        [
          [top - 0.085, 0.004],
          [top, 0.084],
          [top + 0.085, 0.004],
        ],
        8,
      )
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 10; j++) {
        const u = i / 20,
          v = j / 10,
          s = (i + 1) / 20,
          t = (j + 1) / 10
        silk.face(drape(u, t), drape(s, t), drape(s, v), drape(u, v), null, u, 1 - t, s, 1 - v)
        if (j === 9) gold.bar(drape(u, 1), drape(s, 1), 0.018)
        if (j === 0 && i % 3 === 1) gold.bar(drape(u, 0), fixed(1.22 * (u - 0.5), top + 0.04), 0.026)
      }
    const p = drape(0.5, 1)
    gold.lathe(
      p.x,
      p.z,
      [
        [p.y - 0.26, 0.069],
        [p.y - 0.103, 0.021],
        [p.y - 0.068, 0.044],
        [p.y, 0.018],
      ],
      8,
    )
  }
  for (const sign of [-1, 1]) {
    for (const z of [-10.58, 7.46]) banner(4.5 * sign, z, -sign)
    for (const z of [-16.57, 1.52, 13.55]) banner(13.5 * sign, z, -sign)
  }

  // Glazed hips over the outer galleries. Each intersection is tied back to
  // the arcade, so only the narrow muntins interrupt the light on the floor.
  const roofHeight = (x, z) => 8.36 + 0.64 * (1 - max(0, (abs(x) - 7.5) / 6, (abs(z) - 7.5) / 13.5))
  const grid = (x, z) => point(x, roofHeight(x, z), z)
  for (let i = -9; i <= 9; i++)
    for (let j = -14; j <= 14; j++) {
      const x = i * 1.5,
        z = j * 1.5
      const a = grid(x, z),
        b = grid(x + 1.5, z),
        c = grid(x + 1.5, z + 1.5),
        d = grid(x, z + 1.5)
      const edge = abs(i + 0.5) >= 5 || abs(j + 0.5) >= 5
      const primary = (p, q, k) => {
        const m = k % 3 === 0 ? frame : bronze
        m.bar(p, q, m === frame ? 0.071 : 0.035)
      }
      if (i < 9 && (abs(j) >= 5 || abs(i + 0.5) >= 5)) primary(a, b, j)
      if (j < 14 && (abs(i) >= 5 || abs(j + 0.5) >= 5)) primary(a, d, i)
      if (i === 9 || j === 14 || !edge) continue
      const color = [0xc7f5fa, 0xb1e4eb, 0xf3e8cc, 0xdff3ed][(i + j + 24) % 4]
      glass.face(a, d, c, b, color)
      if (abs(i + 0.5) > 8 || abs(j + 0.5) > 13 || (abs(i + 0.5) < 5 && abs(j + 0.5) < 6)) {
        const mid = [mix(a, b, 0.5), mix(b, c, 0.5), mix(c, d, 0.5), mix(d, a, 0.5)]
        for (let t = 0; t < 4; t++) roofGold.bar(mid[t], mid[(t + 1) % 4], 0.026)
        jewel.face(...mid, (i + j) % 2 === 0 ? 0x65c9c8 : 0xffdb91)
      } else {
        bronze.bar(mix(a, d, 0.5), mix(b, c, 0.5), 0.016)
        bronze.bar(mix(a, b, 0.5), mix(d, c, 0.5), 0.016)
      }
    }
  for (const x of rows)
    for (let z = -21; z <= 21; z += 3) {
      if (roofHeight(x, z) < 8.4) continue
      frame.bar(point(x, 8.33, z), grid(x, z), 0.096)
      for (const dz of [-1.1, 1.1]) bronze.bar(point(x, 8.33, z), grid(x, z + dz), 0.045)
    }
  for (const z of [-9, 9])
    for (let x = -12; x <= 12; x += 1.5) frame.bar(point(x, 8.335, z), grid(x, z), 0.057)

  const baseRadius = 6.52
  const dome = (a, v) =>
    polar(baseRadius * cos((v * PI) / 2), a, 9.55 + 4.7 * sin((v * PI) / 2) + 0.13 * v)
  const facets = 32
  const step = TAU / facets
  const edge = (a) => polar(7.5 / max(abs(cos(a)), abs(sin(a))), a, 9)
  const ring = (a, y) => polar(baseRadius, a, y)
  const stones = [0x18b9ba, 0xe8888e, 0xffc969, 0x3699b1]
  const panes = [0x7fe1df, 0xb4efec, 0xa8dcd8, 0xd4edf3]
  for (let i = 0; i < facets; i++) {
    const a = step * i,
      b = step * (i + 1)
    const r = ring(a, 9),
      s = ring(b, 9),
      t = ring(b, 9.55),
      u = ring(a, 9.55)
    frame.bar(edge(a), r, 0.089)
    bronze.bar(edge(b), r, 0.038)
    glass.face(r, s, edge(b), edge(a), panes[i % 4])
    frame.bar(r, u, 0.093)
    jewel.face(r, s, t, u, stones[i % 4])
    roofGold.bar(mix(r, s, 0.5), u, 0.037)
    roofGold.bar(mix(r, s, 0.5), t, 0.037)
    // Elliptical facets, jewel lozenges near the spring line, floral crown.
    for (let j = 0; j < 11; j++) {
      const lo = j / 12,
        hi = (j + 1) / 12
      const p = dome(a, lo),
        q = dome(b, lo),
        n = dome(b, hi),
        m = dome(a, hi)
      roofGold.bar(p, m, i % 4 === 0 ? 0.088 : 0.048, 6)
      if (j > 0) bronze.bar(p, q, j % 3 === 0 ? 0.046 : 0.024)
      if (j === 1 || j === 4 || j === 8) {
        const l = mix(p, m, 0.5),
          r = mix(q, n, 0.5),
          bot = mix(p, q, 0.5),
          up = mix(m, n, 0.5)
        jewel.face(bot, r, up, l, stones[(i + j) % 4])
        for (const [one, two] of [
          [l, bot],
          [bot, r],
          [r, up],
          [up, l],
        ])
          roofGold.bar(one, two, 0.021)
        glass.face(p, q, n, m, panes[i % 4])
      } else if (j === 0 || j > 8 || (i % 4 === 0 && j <= 3)) {
        jewel.face(p, q, n, m, j === 0 ? 0x48bdb4 : stones[(i + (j > 8 ? 2 : 0)) % 4])
      } else {
        glass.face(p, q, n, m, panes[i % 4])
        bronze.bar(i % 2 === 0 ? p : q, i % 2 === 0 ? n : m, 0.016)
      }
    }
  }
  frame.lathe(
    0,
    0,
    [
      [8.91, 6.38],
      [8.91, 6.66],
      [9.044, 6.66],
      [9.044, 6.39],
      [8.91, 6.38],
    ],
    64,
  )
  roofGold.lathe(
    0,
    0,
    [
      [8.875, 6.35],
      [8.95, 6.35],
      [8.973, 6.416],
    ],
    64,
  )
  roofGold.lathe(
    0,
    0,
    [
      [9.431, 6.47],
      [9.502, 6.337],
      [9.613, 6.337],
      [9.622, 6.58],
    ],
    64,
  )
  roofGold.lathe(
    0,
    0,
    [
      [14.14, 0.035],
      [14.23, 0.948],
      [14.34, 0.94],
      [14.54, 0.27],
      [14.7, 0.43],
      [14.97, 0.25],
      [15.84, 0.01],
    ],
    32,
  )
  for (const x of [-4.5, 4.5])
    for (const z of [-3, 3]) {
      const origin = point(x, 8.32, z),
        a = Math.atan2(z, x)
      frame.bar(origin, ring(a, 8.96), 0.16)
      for (const delta of [-0.26, 0.26]) roofGold.bar(origin, ring(a + delta, 8.96), 0.079)
    }

  function chandelier(x, z, top, y, scale, arms) {
    const pos = (r, a, h) => polar(r * scale, a, y + h * scale, x, z)
    const shape = (m, p, n = 12) =>
      m.lathe(
        x,
        z,
        p.map(([h, r]) => [y + h * scale, r * scale]),
        n,
      )
    const drop = (r, a, h, s) => {
      const p = pos(r, a, h)
      const size = scale * s
      const lathe = (m, profile) =>
        m.lathe(
          p.x,
          p.z,
          profile.map(([dy, r]) => [p.y + dy * size, r * size]),
          8,
        )
      lathe(brass, [
        [0, 0.025],
        [-0.06, 0.106],
        [-0.095, 0.103],
      ])
      lathe(bulbs, [
        [-0.095, 0.083],
        [-0.238, 0.139],
        [-0.342, 0.094],
        [-0.482, 0.004],
      ])
      lathe(brass, [
        [-0.368, 0.086],
        [-0.39, 0.066],
        [-0.52, 0.003],
      ])
    }
    brass.bar(point(x, top, z), pos(0, 0, 1.18), 0.024 * scale, 8)
    brass.lathe(
      x,
      z,
      [
        [top - 0.22 * scale, 0.032 * scale],
        [top - 0.09 * scale, 0.199 * scale],
        [top, 0.232 * scale],
      ],
      12,
    )
    shape(brass, [
      [1.41, 0.037],
      [1.26, 0.151],
      [1.189, 0.127],
      [1.09, 0.067],
      [1.023, 0.123],
      [0.98, 0.057],
      [0.11, 0.054],
      [-0.026, 0.19],
      [-0.176, 0.1],
    ])
    shape(
      brass,
      [
        [-0.035, 0.868],
        [-0.035, 0.966],
        [0.08, 0.966],
        [0.08, 0.871],
        [-0.035, 0.868],
      ],
      arms * 2,
    )
    drop(0, 0, -0.167, 1.59)
    for (let i = 0; i < arms; i++) {
      const a = (i * TAU) / arms,
        b = ((i + 1) * TAU) / arms
      const tip = pos(0.92, a, 0.006)
      brass.bar(pos(0.146, a, 0.014), tip, 0.034 * scale)
      if (i % 2 === 0) brass.bar(pos(0.053, a, 1.24), tip, 0.019 * scale)
      const length = i % 2 === 0 ? -0.235 : -0.107
      brass.bar(tip, pos(0.92, a, length), 0.019 * scale)
      drop(0.92, a, length, 0.875)
      const crest = pos(0.918, (a + b) / 2, 0.186)
      brass.bar(tip, crest, 0.018 * scale)
      brass.bar(crest, pos(0.92, b, 0.006), 0.018 * scale)
    }
  }
  chandelier(0, 0, 14.23, 6.04, 1.78, 16)
  for (const x of [-9, 9])
    for (const z of [-15, -6, 6, 15]) chandelier(x, z, roofHeight(x, z), 5.13, 0.78, 8)
  for (const z of [-15, 15]) chandelier(0, z, roofHeight(0, z), 5.47, 1.05, 10)
  for (const batch of batches) batch.finish()
}
