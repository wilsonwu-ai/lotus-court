// The drawing uses metres in the X/Z plane. Annotations use screen pixels.
const ink = '#193f36'
const paper = '#f5f7f4'
const stone = '#fbf8ed'
const trim = '#837b64'
const ns = 'http://www.w3.org/2000/svg'
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const nf = (v) => Number(v.toFixed(3))
const pt = (r, a) => nf(r * Math.cos(a)) + ' ' + nf(r * Math.sin(a))
const path = (d, color, width, fill = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`
const circle = (x, y, r, fill, stroke = 'none', w = 0.04) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const rect = (x, y, w, h, fill, stroke = 'none', sw = 0.04, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" rx="${rx}"/>`
const group = (t, contents) => `<g transform="${t}">${contents}</g>`
const use = (id, x, y, a = 0, s = 1) =>
  `<use href="#lc-${id}" transform="translate(${x} ${y}) rotate(${a}) scale(${s})"/>`
const radial = (n, draw) => repeat(n, (i) => group('rotate(' + nf((i * 360) / n) + ')', draw(i)))
const polygon = (n, r, r2 = r) =>
  'M' + repeat(n * 2, (i) => pt(i % 2 ? r2 : r, (i * Math.PI) / n) + ' ') + 'Z'
const escapeText = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function drawing() {
  let seed = 4303
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function canopy(size, leaves, color) {
    const da = (2 * Math.PI) / leaves
    const outline =
      'M' +
      pt(size, 0) +
      repeat(leaves, (i) => {
        const r = (1.1 + random() * 0.23) * size
        return 'Q' + pt(r, da * (i + 0.45)) + ' ' + pt(size, da * (i + 1))
      }) +
      'Z'
    return (
      path(outline, '#658165', 0.035, color) +
      radial(leaves, () =>
        path(
          'M0 0L' +
            pt(size * (0.48 + random() * 0.5), 0) +
            'M' +
            pt(size * 0.42, 0) +
            'L' +
            pt(size * 0.77, da * 0.3),
          '#96ac86',
          0.018,
        ),
      ) +
      circle(0, 0, 0.06, '#597957')
    )
  }
  const column =
    rect(-0.675, -0.675, 1.35, 1.35, '#efeadd', ink, 0.055) +
    rect(-0.57, -0.57, 1.14, 1.14, stone, trim, 0.026) +
    group('rotate(22.5)', path(polygon(4, 0.53, 0.49), ink, 0.04, '#e3dacc')) +
    circle(0, 0, 0.385, '#42544a', ink, 0.04) +
    circle(0, 0, 0.285, 'none', '#d7ceaf', 0.024)
  const lily =
    path('M0 0 L.21 -.07A.22 .22 0 1 1 .21 .07Z', '#507e62', 0.02, '#87ae76') +
    path('M-.17 0H0M-.11 -.14L0 0L-.11 .14', '#658e64', 0.02)
  const flower =
    radial(8, () => path('M0 0Q-.095 -.11 0 -.24Q.095 -.11 0 0', '#b36a68', 0.015, '#ffe8df')) +
    circle(0, 0, 0.066, '#d08c54')
  const bed =
    rect(-0.96, -2.28, 1.92, 4.56, '#d6e1c5', '#68785c', 0.06, 0.08) +
    rect(-0.86, -2.18, 1.72, 4.36, 'none', '#9aa68b', 0.035) +
    repeat(33, (i) =>
      use(
        i % 3 ? 'bush' : 'bush2',
        nf(((i % 3) - 1) * 0.56 + 0.15 * random() - 0.075),
        nf(Math.floor(i / 3) * 0.375 - 1.92 + random() * 0.12),
        i * 29,
        nf(0.6 + random() * 0.48),
      ),
    ) +
    repeat(11, (i) => use('flower', nf(random() * 1.28 - 0.64), nf(i * 0.35 - 1.8), i * 47, 0.45))
  const planter =
    rect(-0.41, -1.95, 0.82, 3.9, stone, trim, 0.05, 0.075) +
    rect(-0.34, -1.87, 0.68, 3.74, '#8ea380', '#70815f', 0.025) +
    repeat(10, (i) =>
      use(i % 2 ? 'bush' : 'bush2', nf(0.1 * random() - 0.05), nf(i * 0.372 - 1.67), i * 47, 0.83),
    ) +
    repeat(14, (i) => use('flower', nf(random() * 0.4 - 0.2), nf(i * 0.249 - 1.64), i * 37, 0.52))
  const defs = `<defs>
    <pattern id="lc-pavers" patternUnits="userSpaceOnUse" x="-.75" width="1.5" height="1.5">
      ${rect(0, 0, 1.5, 1.5, '#f6f2e8')}${path('M1.5 0H0V1.5', '#cdc9b8', 0.043)}
      ${path('M0 .1L.1 0M1.4 0L1.5 .1M1.5 1.4L1.4 1.5M0 1.4L.1 1.5', '#bdbaa9', 0.022)}
    </pattern>
    <pattern id="lc-water" patternUnits="userSpaceOnUse" width="1.8" height="1.7">
      ${rect(0, 0, 1.8, 1.7, '#a2d4cf')}
      ${path('M.1 0V.6M.53 .73V1.57M1.12 .28V.86M1.5 1V1.4', '#e2f3e9', 0.036)}
      ${path('M.2 .32V1M.84 1.12V1.67M1.6 .24V.5', '#83beb9', 0.028)}
    </pattern>
    <g id="lc-column">${column}</g>
    <g id="lc-lily">${lily}</g><g id="lc-flower">${flower}</g>
    <g id="lc-tree">${canopy(1.43, 28, '#c1d6a9')}</g>
    <g id="lc-tree2">${canopy(1.33, 23, '#b2cd9f')}</g>
    <g id="lc-bush">${canopy(0.329, 10, '#95b382')}</g>
    <g id="lc-bush2">${canopy(0.342, 11, '#b4c68a')}</g>
    <g id="lc-bed">${bed}</g><g id="lc-planter">${planter}</g>
  </defs>`
  const pool = () =>
    rect(-3.73, 3.92, 7.46, 14.16, stone, trim, 0.055) +
    rect(-3.45, 4.2, 6.9, 13.6, 'url(#lc-water)', '#376e65', 0.065) +
    rect(-3.32, 4.33, 6.64, 13.34, 'none', '#78aea8', 0.055) +
    repeat(2, (j) =>
      group(
        'scale(' + (j ? -1 : 1) + ' 1)',
        repeat(13, (i) => path('M3.45 ' + nf(4.7 + i * 1.05) + 'h.28', trim, 0.022)) +
          repeat(7, (i) => path('M' + (i - 3) + ' 3.92v.28M' + (i - 3) + ' 17.8v.28', trim, 0.018)) +
          repeat(9, (i) => {
            const x = nf(1.25 + random() * 1.48),
              y = nf(5.1 + 1.44 * i + random() * 0.38)
            return group(
              `translate(${x} ${y})`,
              repeat(4, (k) =>
                use(
                  'lily',
                  nf(0.42 * Math.cos(k * 1.76)),
                  nf(0.44 * Math.sin(k * 1.76)),
                  nf(random() * 360),
                  nf(0.55 + random() * 0.73),
                ),
              ) + (i % 3 === 0 ? '' : use('flower', 0, 0, i * 16, 0.95)),
            )
          }),
      ),
    )
  const fountain =
    circle(0, 0, 2.93, stone, trim, 0.055) +
    radial(24, () => path('M0 -2.93V-2.65', trim, 0.025)) +
    circle(0, 0, 2.65, 'url(#lc-water)', '#376e65', 0.065) +
    repeat(3, (i) => circle(0, 0, 1.69 + 0.31 * i, 'none', '#f2fff0', 0.04)) +
    radial(
      12,
      () => path('M0 -1.34V-2.12', '#f5fbeb', 0.07) + circle(0, -2.15, 0.1, '#e9ffef', '#85b4a5'),
    ) +
    path(polygon(12, 1.47, 1.16), trim, 0.05, stone) +
    path(polygon(12, 1.25, 0.97), trim, 0.035, '#86c6bc') +
    radial(12, () => path('M0 0Q-.38 -.61 0 -1Q.38 -.61 0 0', '#916f46', 0.031, '#efdbad')) +
    circle(0, 0, 0.48, stone, trim, 0.04) +
    circle(0, 0, 0.34, '#b49961', ink, 0.04) +
    circle(0, 0, 0.16, stone)
  const model =
    rect(-13.5, -21, 27, 42, 'url(#lc-pavers)', ink, 0.085) +
    rect(-13.26, -20.76, 26.52, 41.52, 'none', trim, 0.04) +
    repeat(2, (j) =>
      group(
        'rotate(' + j * 180 + ')',
        rect(9.53, -20.69, 3.67, 41.38, '#eae8db', trim, 0.044) +
          rect(5.26, -20.69, 4.16, 41.38, 'none', trim, 0.035) +
          rect(5.42, -20.49, 3.84, 40.98, 'none', '#b6ae95', 0.034) +
          [-18, -12, -6, 6, 12, 18]
            .map(
              (z) =>
                use('bed', 11.45, z, 0, 1.08) +
                (Math.abs(z) === 12
                  ? use('tree2', 11.45, z, 0, 0.64) +
                    use('tree2', 11.45, z - 1.52, 4, 0.41) +
                    use('tree2', 11.45, z + 1.52, 9, 0.41)
                  : use('tree', 11.45, z, z * 4)),
            )
            .join('') +
          [-12, -6.46, 6.46, 12]
            .map((z) => use('planter', 4.41, z, 0, Math.abs(z) > 10 ? 1.06 : 0.89))
            .join('') +
          [-16.92, 16.92]
            .map(
              (z) =>
                circle(4.45, z, 0.455, stone, trim) +
                use('bush', 4.45, z, 0, 1.35) +
                use('flower', 4.45, z),
            )
            .join('') +
          pool(),
      ),
    ) +
    fountain +
    [-13.5, -4.5, 4.5, 13.5].map((x) => repeat(8, (i) => use('column', x, -21 + 6 * i))).join('')
  return { defs, model }
}

function dimensions(w, h, cols, rows, small) {
  function series(length, count, total) {
    const gap = small ? 16 : 20
    const start = -length / 2
    let d = `M${start} -${gap}h${length}M${start} -${2 * gap}h${length}`
    let text = ''
    for (let i = 0; i <= count; i++) {
      const x = start + (length * i) / count,
        end = !i || i === count
      d += `M${x} -2V-${(end ? 2 : 1) * gap + 4}M${x - 3} ${3 - gap}l6 -6`
      if (end) d += `M${x - 3} ${3 - 2 * gap}l6 -6`
      if (i < count && length / count > 32)
        text += `<text x="${x + length / count / 2}" y="${-gap - 4}">${(total / count).toFixed(2)}</text>`
    }
    return (
      path(d, '#75867c', 0.75) +
      text +
      `<text y="${-gap * 2 - 4}" font-weight="600">${total.toFixed(2)} m</text>`
    )
  }
  return (
    `<g fill="#425b52" text-anchor="middle" font-size="${small ? 9 : 11}" style="font-variant-numeric:tabular-nums">` +
    group(`translate(0 ${-h / 2 - 6})`, series(w, cols, cols === 7 ? 42 : 27)) +
    group(`translate(${-w / 2 - 6} 0) rotate(-90)`, series(h, rows, rows === 7 ? 42 : 27)) +
    '</g>'
  )
}

function ruler(k) {
  const unit = [10, 5, 2, 1, 0.5, 0.2, 0.1].find((n) => n * k < 126) || 0.1
  const width = unit * k
  return (
    rect(0, 0, width, 5, '#fff', ink, 0.9) +
    repeat(2, (i) => rect((i * width) / 2, 0, width / 4, 5, ink)) +
    `<g font-size="10" fill="${ink}"><text y="-5">0</text>
       <text text-anchor="middle" x="${width / 2}" y="-5">${unit / 2}</text>
       <text text-anchor="end" x="${width}" y="-5">${unit} m</text></g>`
  )
}
function north(across) {
  return (
    group(
      'rotate(' + (across ? 90 : 0) + ')',
      path('M0 -17L7 12L0 7L-7 12Z', ink, 1, paper) + path('M0 -17L0 7L-7 12Z', ink, 0.9, ink),
    ) +
    `<text x="${across ? 28 : 0}" y="${across ? 4 : -21}" text-anchor="middle" fill="${ink}" font-weight="650" font-size="12">N</text>`
  )
}

export function createPlan(host, places, onVisit) {
  const { defs, model } = drawing()
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('xmlns', ns)
  svg.setAttribute('width', '100%')
  svg.setAttribute('height', '100%')
  svg.setAttribute('aria-label', 'Lotus Court floor plan')
  svg.setAttribute('font-family', 'system-ui, sans-serif')
  svg.style.cssText = 'display:block;touch-action:none;user-select:none;cursor:grab;background:' + paper
  svg.innerHTML =
    defs +
    `<style>
    .lc-place {cursor:pointer}
    .lc-place:hover .lc-tag,.lc-place:focus-visible .lc-tag {fill:#e2eee0;stroke:${ink};stroke-width:1.6}
    .lc-place:focus {outline:none}
    </style>
    ${rect(0, 0, '100%', '100%', paper)}
    <g class="lc-board">
      <g class="lc-model">${model}</g>
      <g class="lc-dims"></g>
      <g class="lc-spots"></g>
      <g class="lc-you" pointer-events="none">
        ${path('M0 -19L-7 -6L7 -6Z', '#fff', 1.5, '#146c57')}
        ${circle(0, 0, 7, '#146c57', '#fff', 2)}
        ${circle(0, 0, 2, '#fff')}
      </g>
    </g>
    <g class="lc-key" pointer-events="none"></g>`
  host.append(svg)
  const el = (name) => svg.querySelector('.lc-' + name)
  const board = el('board'),
    geom = el('model'),
    dims = el('dims'),
    spots = el('spots'),
    you = el('you'),
    key = el('key')
  const measure = document.createElement('canvas').getContext('2d')
  let w = 0,
    h = 0,
    across = true,
    small = false,
    k = 1,
    fit = 1,
    cx = 0,
    cy = 0,
    dx = 0,
    dy = 0,
    scale = 1,
    player = null,
    top = 70,
    bottom = 94
  const project = (x, z) => (across ? [-z * k, x * k] : [x * k, z * k])
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  function update(x, z, yaw) {
    if (player && player.x === x && player.z === z && player.yaw === yaw) return
    player = { x, z, yaw }
    position()
  }
  function position() {
    if (!player) {
      you.setAttribute('visibility', 'hidden')
      return
    }
    you.removeAttribute('visibility')
    const [x, y] = project(player.x, player.z)
    you.setAttribute(
      'transform',
      `translate(${x} ${y}) rotate(${(player.yaw * 180) / Math.PI + (across ? 90 : 0)})`,
    )
  }
  function labels() {
    const f = small ? 10.5 : 12,
      ht = small ? 24 : 28
    measure.font = '600 ' + f + 'px system-ui, sans-serif'
    spots.innerHTML = places
      .map(({ name, x, z }, i) => {
        const [px, py] = project(x, z)
        const width = Math.ceil(measure.measureText(name).width) + ht + 9
        const side = across && Math.abs(x) < 1
        const below = across ? x > 1 : z < -18 || z > 5
        const lx = side ? -width - 16 : -width / 2
        const ly = side ? -ht / 2 : below ? 16 : -16 - ht
        const label = escapeText(name)
        return `<g class="lc-place" role="button" tabindex="0" data-index="${i}" transform="translate(${px} ${py})">
        ${path('M0 0L' + (side ? -16 : 0) + ' ' + (side ? 0 : below ? 16 : -16), ink, 1.4)}
        ${circle(0, 0, 4, ink, paper, 1.5)}
        <g transform="translate(${lx} ${ly})">
          ${rect(0, 1.5, width, ht, '#1c483623', 'none', 0, 4)}
          <rect class="lc-tag" width="${width}" height="${ht}" fill="#fffef8" stroke="#698277" stroke-width=".85" rx="4"/>
          ${circle(ht / 2, ht / 2, ht / 2 - 4, ink)}
          <text x="${ht / 2}" y="${ht / 2 + 3.4}" text-anchor="middle" fill="white" font-size="10" font-weight="600">${i + 1}</text>
          <text x="${ht}" y="${ht / 2 + f * 0.35}" fill="${ink}" font-size="${f}" font-weight="600">${label}</text>
        </g></g>`
      })
      .join('')
  }
  function pan() {
    const limitX = (across ? 21 : 13.5) * k + w * 0.31,
      limitY = (across ? 13.5 : 21) * k + (h - top - bottom) * 0.34
    dx = clamp(dx, -limitX, limitX)
    dy = clamp(dy, -limitY, limitY)
    board.setAttribute('transform', `translate(${cx + dx} ${cy + dy})`)
  }
  function draw() {
    k = fit * scale
    const W = (across ? 42 : 27) * k,
      H = (across ? 27 : 42) * k
    geom.setAttribute('transform', `scale(${k}) rotate(${across ? 90 : 0})`)
    dims.innerHTML = dimensions(W, H, across ? 7 : 3, across ? 3 : 7, small)
    const foot = h - bottom - 10
    key.innerHTML =
      group(`translate(${cx - (across ? 21 : 13.5) * fit} ${foot})`, ruler(k)) +
      group(
        `translate(${cx + (across ? 21 : 13.5) * fit - 11} ${foot - (across ? 3 : 6)})`,
        north(across),
      )
    labels()
    position()
    pan()
  }
  function layout(width, height, exporting = false) {
    if (!width || !height) return
    w = width
    h = height
    small = w < 700 || h < 530
    top = exporting ? 72 : w <= 510 ? 116 : 70
    bottom = exporting ? 64 : 94
    const room = Math.max(100, h - top - bottom)
    across = w >= room
    const horizontal = small ? 80 : 123,
      vertical = small ? 104 : 128
    fit = Math.max(
      1,
      Math.min((w - horizontal) / (across ? 43.35 : 28.35), (room - vertical) / (across ? 28.35 : 43.35)),
    )
    cx = w / 2 + (small ? 14 : 18)
    cy = top + room / 2 + (small ? 1 : 7)
    draw()
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    if (w === host.clientWidth && h === host.clientHeight) return
    dx = dy = 0
    layout(host.clientWidth, host.clientHeight)
  }
  new ResizeObserver(resize).observe(host)
  resize()
  function zoom(factor, fx = cx, fy = cy) {
    if (!Number.isFinite(factor) || factor <= 0) return
    const next = clamp(scale * factor, 1, 9)
    if (scale === next) return
    dx = ((cx + dx - fx) * next) / scale + fx - cx
    dy = ((cy + dy - fy) * next) / scale + fy - cy
    scale = next
    draw()
  }
  function reset() {
    dx = dy = 0
    scale = 1
    resize()
    draw()
  }
  function download() {
    const old = [w, h, scale, dx, dy]
    dx = dy = 0
    scale = 1
    layout(1460, 1050, true)
    const copy = svg.cloneNode(true)
    ;[w, h, scale, dx, dy] = old
    layout(w, h)
    copy.setAttribute('width', '1460')
    copy.setAttribute('height', '1050')
    copy.setAttribute('viewBox', '0 0 1460 1050')
    copy.querySelector('.lc-you').remove()
    copy.insertAdjacentHTML(
      'beforeend',
      `<text x="77" y="58" font-size="23" fill="${ink}" font-weight="600">Lotus Court</text>
      <text x="1383" y="58" text-anchor="end" fill="${ink}" font-size="14">Floor plan · Dimensions in metres</text>`,
    )
    const blob = new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'Lotus-Court.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }

  const pointers = new Map()
  let pressed = null
  const point = (e) => {
    const r = svg.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.035 : 0.0018)), ...point(e))
    },
    { passive: false },
  )
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const p = point(e)
    pointers.set(e.pointerId, p)
    pressed = pointers.size === 1 ? { p, index: e.target.closest('[data-index]')?.dataset.index } : null
    svg.setPointerCapture(e.pointerId)
    svg.style.cursor = 'grabbing'
  })
  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return
    const [x, y] = point(e),
      [ox, oy] = pointers.get(e.pointerId)
    pointers.set(e.pointerId, [x, y])
    if (pressed && Math.hypot(x - pressed.p[0], y - pressed.p[1]) > 4) pressed = null
    if (pointers.size === 2) {
      const [ax, ay] = pointers.get([...pointers.keys()].find((id) => id !== e.pointerId))
      zoom(Math.hypot(x - ax, y - ay) / Math.max(1, Math.hypot(ox - ax, oy - ay)), ax, ay)
    } else if (!pressed && pointers.size === 1) {
      dx += x - ox
      dy += y - oy
      pan()
    }
  })
  function release(e) {
    if (!pointers.delete(e.pointerId)) return
    const index = pressed?.index
    pressed = null
    if (!pointers.size) svg.style.cursor = 'grab'
    if (e.type === 'pointerup' && index !== undefined) onVisit(+index)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    svg.addEventListener(type, release)
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const place = e.target.closest('[data-index]')
    if (place) {
      e.preventDefault()
      onVisit(+place.dataset.index)
    }
  })
  return { update, zoom, reset, download }
}
