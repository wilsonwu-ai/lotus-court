import { icon } from './icons.js'
import { createEngine, mobile, clamp } from './engine.js'
import { createPlan } from './plan.js'
import { ambience } from './sound.js'

const $ = (id) => document.getElementById(id)
const all = (selector) => [...document.querySelectorAll(selector)]
const action = (id, fn) => $(id).addEventListener('click', fn)
const pressed = (el, value) => el.setAttribute('aria-pressed', String(value))
const setIcon = (id, name, label) => {
  const button = $(id)
  button.innerHTML = icon(name)
  button.setAttribute('aria-label', label)
  button.title = label
}
const places = [
  { name: 'South gallery', x: -5.82, z: 8.18, yaw: 0.64, pitch: 0.155 },
  { name: 'Lotus fountain', x: 0, z: 3.53, yaw: 0, pitch: 0.1 },
  { name: 'Lily pool', x: 6.6, z: 12.1, yaw: -1.23, pitch: -0.095 },
  { name: 'West arcade', x: -7.1, z: -9.3, yaw: 2.86, pitch: 0.16 },
  { name: 'Lake terrace', x: 0.1, z: -20.17, yaw: 3.14, pitch: 0.16 },
  { name: 'East arcade', x: 6.95, z: -4.6, yaw: -2.27, pitch: 0.25 },
]
const pose = { ...places[0], eye: 1.65 }
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
let mode = 'walk',
  active = 0,
  engine,
  tour = -1,
  elapsed = 0,
  walkTo = null
let time = 0,
  lastTime = 0,
  lastMoved = 0,
  sound = null,
  music = false,
  toast,
  selectedPage = 'layers'
let stickX = 0,
  stickY = 0,
  anim = 0,
  paused = false
const keys = new Set()
const plan = createPlan($('plan'), places, visit)
const canvas = $('view')
const mini = $('mini')
const svgBody = document.querySelector('.lc-model').innerHTML
mini.innerHTML =
  '<g transform="rotate(90)">' +
  svgBody +
  '</g><g id="bearing"><path d="M0 -6L-3 -1L3 -1Z" fill="#1c8771" stroke="#fff" stroke-width=".35"/><circle r="1.9" fill="#165c4a" stroke="white" stroke-width=".6"/></g>'
// The miniature shares its plan symbols with the larger drawing.
mini.prepend(document.querySelector('#plan svg defs').cloneNode(true))
mini.querySelectorAll('[id^=lc-]').forEach((el) => (el.id = 'm-' + el.id))
mini
  .querySelectorAll('use')
  .forEach((el) => el.setAttribute('href', el.getAttribute('href').replace('#lc-', '#m-lc-')))
const bearing = $('bearing')
const dest = $('destinations')
places.forEach((p, i) => {
  const b = document.createElement('button')
  b.innerHTML = icon('pin') + p.name + icon('next')
  b.addEventListener('click', () => visit(i))
  dest.append(b)
})
function locate(force = false) {
  let index = 0,
    d = Infinity
  for (const [i, p] of places.entries()) {
    const distance = (pose.x - p.x) ** 2 + (pose.z - p.z) ** 2
    if (distance < d) {
      d = distance
      index = i
    }
  }
  if (index !== active || force) {
    active = index
    $('current').textContent = places[index].name
    Array.from(dest.children).forEach((el, i) => el.setAttribute('aria-current', String(i === active)))
  }
  bearing.setAttribute(
    'transform',
    `translate(${-pose.z} ${pose.x}) rotate(${(pose.yaw * 180) / Math.PI + 90})`,
  )
}
function hint(text = '', length = 5500) {
  clearTimeout(toast)
  $('hint').innerHTML = text
  if (text) toast = setTimeout(() => hint(), length)
}
const walkHint = mobile
  ? 'Drag to look · Use the joystick to walk'
  : '<kbd>W A S D</kbd> Walk <span></span>' + icon('mouse') + ' Drag to look'
function panel(id, open) {
  const btn = id === 'places' ? 'locations' : 'settings'
  $(id).hidden = !open
  $(btn).setAttribute('aria-expanded', String(open))
}
function closePanels() {
  panel('places', false)
  panel('inspector', false)
}
action('locations', () => {
  const open = $('places').hidden
  closePanels()
  panel('places', open)
})
action('settings', () => {
  const open = $('inspector').hidden
  closePanels()
  panel('inspector', open)
  hint()
})
action('help', () => {
  closePanels()
  stopTour()
  $('guide').showModal()
})
$('guide').querySelector('.close').onclick = () => $('guide').close()
$('inspector').querySelector('.close').onclick = closePanels
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.panel,#settings,#locations')) closePanels()
})
function switchMode(value, showHint = true) {
  stopTour()
  closePanels()
  hint()
  keys.clear()
  walkTo = null
  mode = value
  document.body.dataset.view = value
  engine.setMode(mode)
  $('plan').hidden = mode !== 'plan'
  canvas.hidden = mode === 'plan'
  all('[data-mode]').forEach((b) => pressed(b, b.dataset.mode === mode))
  if (mode === 'plan') {
    plan.update(pose.x, pose.z, pose.yaw)
    plan.reset()
  }
  if (mode === 'model' && showHint)
    hint(mobile ? 'Drag to orbit · Pinch to zoom' : 'Drag to orbit <span></span> Scroll to zoom', 4200)
  if (mode === 'walk' && showHint) hint(walkHint)
}
function visit(i) {
  Object.assign(pose, places[i], { eye: 1.65 })
  switchMode('walk', false)
  locate(true)
  canvas.focus({ preventScroll: true })
}
all('[data-mode]').forEach((b) => (b.onclick = () => switchMode(b.dataset.mode)))
action('minimap', () => switchMode('plan'))
action('save', () => plan.download())
const zoom = (amount) => {
  if (mode === 'plan') plan.zoom(amount)
  else engine.orbit.scale = clamp(engine.orbit.scale / amount, 0.235, 2.2)
}
action('in', () => zoom(1.2))
action('out', () => zoom(1 / 1.2))
action('reset', () => {
  if (mode === 'plan') plan.reset()
  else Object.assign(engine.orbit, { azimuth: 0, elevation: 0.71, scale: 1 })
})
canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'model') return
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.0018))
  },
  { passive: false },
)

function section() {
  const h = +$('height').value
  $('cutLabel').value = h >= 16 ? 'Full' : h.toFixed(1) + ' m'
  engine.cut(h)
}
$('height').oninput = section
const layerNames = {
  roof: 'Roof framing',
  glass: 'Glazing',
  details: 'Finishes',
  lamps: 'Chandeliers',
  water: 'Water & lilies',
  garden: 'Planting',
}
const order = Object.keys(layerNames)
for (const id of order) {
  const btn = document.createElement('button')
  btn.dataset.layer = id
  btn.addEventListener('click', () => {
    const item = engine.layers[id]
    item.visible = !item.visible
    syncLayers()
  })
  $('layer-list').append(btn)
}
function syncLayers() {
  let count = 0
  const state = order.map((id) => engine.layers[id].visible)
  all('[data-layer]').forEach((b, i) => {
    if (state[i]) count++
    pressed(b, state[i])
    b.innerHTML = layerNames[order[i]] + icon(state[i] ? 'eye' : 'hide')
  })
  $('sequence').value = count
  $('count').value = count + ' / ' + order.length
  all('[data-count]').forEach((b) =>
    pressed(
      b,
      state.every((v, i) => v === i < +b.dataset.count),
    ),
  )
  engine.invalidate()
}
function preset(n) {
  order.forEach((id, i) => (engine.layers[id].visible = i < n))
  syncLayers()
}
all('[data-count]').forEach((b) => (b.onclick = () => preset(+b.dataset.count)))
$('sequence').oninput = () => preset(+$('sequence').value)
function lighting() {
  const t = +$('time').value,
    c = +$('clouds').value,
    g = +$('glow').value
  $('clock').value =
    (Math.floor(t) % 12 || 12) +
    ':' +
    String(Math.round((t % 1) * 60)).padStart(2, '0') +
    (t < 12 ? ' am' : ' pm')
  $('cloudLabel').value = c + '%'
  $('glowLabel').value = g + '%'
  const night = t >= 19.35 || t < 5.65
  setIcon('day', night ? 'sun' : 'moon', night ? 'Switch to day' : 'Switch to night')
  engine.light(t, c / 100, g / 100)
}
for (const id of ['time', 'clouds', 'glow']) $(id).oninput = lighting
action('day', () => {
  const t = +$('time').value
  $('time').value = t >= 19.35 || t < 5.65 ? 16.3 : 20.5
  lighting()
})
all('[data-page]').forEach(
  (b) =>
    (b.onclick = () => {
      selectedPage = b.dataset.page
      for (const tab of all('[data-page]')) {
        const shown = tab.dataset.page === selectedPage
        pressed(tab, shown)
        $(tab.dataset.page).hidden = !shown
      }
    }),
)
$('quality').onchange = () => engine.resize(+$('quality').value)
action('restore', () => {
  preset(6)
  $('quality').value = 1
  engine.resize(1)
  for (const id of ['time', 'clouds', 'glow', 'height']) $(id).value = $(id).defaultValue
  lighting()
  section()
})
action('sound', () => {
  if (!sound) sound = ambience()
  music = !music
  sound.set(music)
  setIcon('sound', music ? 'audio' : 'mute', music ? 'Sound on' : 'Sound off')
  pressed($('sound'), music)
  if (music)
    setTimeout(() => {
      if (music) sound.bird()
    }, 240)
})
action('photo', () => {
  engine.draw(pose, time)
  canvas.toBlob((blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'lotus-court-' + places[active].name.toLowerCase().replaceAll(' ', '-') + '.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  })
})

// Each shot is a dolly between two poses along a clear part of the promenade.
const shots = [
  [0, [-7.1, 15, 0.32, 0.15], [-6.8, 6.2, 0.69, 0.19]],
  [1, [-3.8, 3.43, 0.85, 0.14], [2.98, 3.45, -0.72, 0.28]],
  [2, [6.65, 14.3, -1.12, -0.09], [6.48, 8.2, -1.68, -0.14]],
  [5, [7.14, -10.55, -2.82, 0.11], [6.88, -2.6, -1.91, 0.55]],
  [3, [-6.78, -3.2, 0.15, 0.3], [-6.95, -15, 0.47, 0.09]],
  [4, [-4, -19.6, 2.88, 0.15], [3.68, -19.5, 3.38, 0.12]],
]
function startTour(i) {
  if (mode !== 'walk') switchMode('walk', false)
  closePanels()
  keys.clear()
  walkTo = null
  hint()
  tour = (i + shots.length) % shots.length
  elapsed = 0
  $('tour').hidden = false
  $('stop').textContent = places[shots[tour][0]].name
  setIcon('play', 'pause', 'Pause guided tour')
  pressed($('play'), true)
  paused = false
}
function stopTour() {
  if (tour < 0) return
  tour = -1
  paused = false
  $('tour').hidden = true
  setIcon('play', 'play', 'Play guided tour')
  pressed($('play'), false)
}
function advanceTour(dt) {
  if (paused) return
  elapsed += dt
  if (elapsed > 9) {
    if (tour === shots.length - 1) {
      stopTour()
      return
    }
    startTour(tour + 1)
  }
  const [, a, b] = shots[tour],
    f = 0.5 - 0.5 * Math.cos((Math.PI * elapsed) / 9)
  const [x, z, yaw, pitch] = a.map((v, i) => v + (b[i] - v) * f)
  Object.assign(pose, { x, z, yaw, pitch, eye: 1.65 })
}
action('play', () => {
  if (tour < 0) return startTour(0)
  paused = !paused
  setIcon('play', paused ? 'play' : 'pause', paused ? 'Resume guided tour' : 'Pause guided tour')
  pressed($('play'), !paused)
})
action('previous', () => startTour(tour - 1))
action('next', () => startTour(tour + 1))
action('exitTour', stopTour)

const movingKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closePanels()
    stopTour()
    hint()
    walkTo = null
    return
  }
  if (
    $('guide').open ||
    e.target.matches('input,select') ||
    mode !== 'walk' ||
    !movingKeys.includes(e.code)
  )
    return
  e.preventDefault()
  stopTour()
  keys.add(e.code)
  walkTo = null
  hint()
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  resetStick()
})
const pressedKey = (a, b) => Number(keys.has(a) || keys.has(b))
function valid(x, z) {
  const u = Math.abs(x),
    v = Math.abs(z)
  if (u > 13.47 || v > 20.95 || Math.hypot(x, z) < 3.11) return false
  if (u < 3.98 && v > 3.62 && v < 18.38) return false
  if ((Math.abs(u - 4.5) < 0.92 || Math.abs(u - 13.5) < 0.92) && Math.abs((v % 6) - 3) < 0.94)
    return false
  if (engine.layers.garden.visible) {
    if (u > 10.06 && u < 12.83 && v > 3.2 && Math.abs(((v + 3) % 6) - 3) < 2.78) return false
    if (u < 5.3 && u > 3.7 && v > 4.05 && v < 17.62) return false
  }
  return true
}
function step(dt) {
  const f = pressedKey('KeyW', 'ArrowUp') - pressedKey('KeyS', 'ArrowDown') - stickY
  const r = pressedKey('KeyD', 'ArrowRight') - pressedKey('KeyA', 'ArrowLeft') + stickX
  const speed = (dt * 3.5) / Math.max(1, Math.hypot(f, r))
  const c = Math.cos(pose.yaw),
    s = Math.sin(pose.yaw)
  let dx = (f * s + r * c) * speed,
    dz = (r * s - f * c) * speed
  if (walkTo) {
    const vx = walkTo.x - pose.x,
      vz = walkTo.z - pose.z,
      d = Math.hypot(vx, vz)
    if (d < 0.1) {
      walkTo = null
      return
    }
    dx = (vx * speed) / d
    dz = (vz * speed) / d
  }
  if (dx || dz) {
    const { x, z } = pose
    if (valid(x + dx, z)) pose.x += dx
    if (valid(pose.x, z + dz)) pose.z += dz
    if (Math.hypot(pose.x - x, pose.z - z) < 0.0002) walkTo = null
    else lastMoved = time
  }
  pose.eye = 1.65 + (reduced ? 0 : 0.024 * Math.sin(time * 10) * Math.max(0, 1 - (time - lastMoved) * 5))
}
const pointers = new Map()
let clickStart = null
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return
  stopTour()
  walkTo = null
  hint()
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, [e.clientX, e.clientY])
  clickStart = pointers.size === 1 ? [e.clientX, e.clientY] : null
}
canvas.onpointermove = (e) => {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const x = e.clientX,
    y = e.clientY,
    dx = x - prev[0],
    dy = y - prev[1]
  if (clickStart && Math.hypot(x - clickStart[0], y - clickStart[1]) > 5) clickStart = null
  if (pointers.size === 2 && mode === 'model') {
    const [x0, y0] = [...pointers.entries()].find(([k]) => k !== e.pointerId)[1]
    zoom(Math.hypot(x - x0, y - y0) / Math.max(1, Math.hypot(prev[0] - x0, prev[1] - y0)))
  } else if (mode === 'walk') {
    const unit = 2.1 / Math.min(880, innerWidth)
    pose.yaw -= dx * unit
    pose.pitch = clamp(pose.pitch + dy * unit, -1.36, 1.52)
  } else {
    engine.orbit.azimuth -= dx * 0.007
    engine.orbit.elevation = clamp(engine.orbit.elevation + dy * 0.006, 0.11, 1.565)
  }
  pointers.set(e.pointerId, [x, y])
}
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  if (clickStart && mode === 'walk') {
    const p = engine.floorAt(e.clientX, e.clientY)
    if (p && valid(p.x, p.z)) walkTo = p
    else if (p) hint('Tap a clear path to walk', 1900)
  }
  clickStart = null
}
canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId)
  clickStart = null
}
const stick = $('stick')
function resetStick() {
  stickX = stickY = 0
  stick.firstElementChild.style.transform = ''
}
function joystick(e) {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const box = stick.getBoundingClientRect(),
    x = e.clientX - box.x - box.width / 2,
    y = e.clientY - box.y - box.height / 2
  const m = Math.max(31, Math.hypot(x, y))
  stickX = x / m
  stickY = y / m
  stick.firstElementChild.style.transform = `translate(${stickX * 29}px,${stickY * 29}px)`
}
stick.onpointerdown = (e) => {
  stopTour()
  walkTo = null
  hint()
  stick.setPointerCapture(e.pointerId)
  joystick(e)
}
stick.onpointermove = joystick
stick.onlostpointercapture = resetStick

let tracking = []
function hasMoved() {
  if (tracking[0] === pose.x && tracking[1] === pose.z && tracking[2] === pose.yaw) return false
  tracking = [pose.x, pose.z, pose.yaw]
  return true
}
let nextAudio = 0,
  nextBird = 7
function frame(timestamp) {
  const dt = Math.max(0, Math.min(0.1, (timestamp - lastTime) / 1000))
  time += dt
  lastTime = timestamp
  if (mode === 'walk') {
    if (tour >= 0) advanceTour(dt)
    else step(dt)
    if (hasMoved()) locate()
  }
  if (music && time > nextAudio) {
    sound.update(Math.hypot(pose.x, pose.z), engine.layers.water.visible)
    if (time > nextBird) {
      sound.bird()
      nextBird = time + 7 + Math.random() * 15
    }
    nextAudio = time + 0.25
  }
  engine.draw(pose, time)
  anim = requestAnimationFrame(frame)
}
function start() {
  try {
    engine = createEngine(canvas)
    lighting()
    section()
    syncLayers()
    locate(true)
    switchMode('walk')
    frame(performance.now())
    $('loading').classList.add('ready')
    setTimeout(() => ($('loading').hidden = true), 600)
    window.addEventListener('resize', () => engine.resize())
    document.addEventListener('visibilitychange', () => {
      if (music) sound.set(!document.hidden)
      if (document.hidden) cancelAnimationFrame(anim)
      else {
        lastTime = performance.now()
        anim = requestAnimationFrame(frame)
      }
    })
  } catch (e) {
    console.error(e)
    $('status').textContent =
      'The garden needs WebGL 2. Enable hardware acceleration or try a different browser.'
  }
}
requestAnimationFrame(start)
