import * as T from './vendor/three.js'
import { buildArchitecture } from './architecture.js'
import { buildGarden } from './garden.js'
import { buildLandscape } from './landscape.js'

export const mobile = matchMedia('(pointer: coarse)').matches
export const clamp = T.MathUtils.clamp
const mix = T.MathUtils.lerp
export function createEngine(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const invalidate = () => {
    renderer.shadowMap.needsUpdate = true
    dirty = true
  }
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(66, 1, 0.045, 420)
  camera.rotation.order = 'YXZ'
  scene.fog = new T.FogExp2(0xfff7e5, 0.009)
  const layers = {}
  for (const id of [
    'site',
    'foundation',
    'structure',
    'roof',
    'glass',
    'details',
    'lamps',
    'water',
    'garden',
  ]) {
    const g = (layers[id] = new T.Group())
    g.name = id
    scene.add(g)
  }
  const sun = new T.Vector3(1, 0.8, 0.38).normalize()
  const hemi = new T.HemisphereLight(0xe2efff, 0xffe2c8, 1.4)
  const sunlight = new T.DirectionalLight(0xffe9c3, 2.6)
  sunlight.castShadow = true
  Object.assign(sunlight.shadow.camera, {
    left: -26,
    right: 26,
    bottom: -24,
    top: 24,
    near: 0.1,
    far: 105,
  })
  sunlight.shadow.camera.updateProjectionMatrix()
  sunlight.shadow.bias = -0.00018
  sunlight.shadow.normalBias = 0.019
  scene.add(sunlight, hemi)
  const lampLights = [-13, 0, 13].map((z) => {
    const bulb = new T.PointLight(0xffc77b, 0, 20, 1.85)
    bulb.position.set(0, 4.1, z)
    layers.lamps.add(bulb)
    return bulb
  })
  const landscape = buildLandscape(layers, renderer, scene, sun, mobile)
  buildArchitecture(layers)
  for (const panel of layers.roof.children.slice())
    if (panel.material?.transparent) layers.glass.add(panel)
  buildGarden(layers)
  renderer.localClippingEnabled = true
  const section = [new T.Plane(new T.Vector3(0, -1, 0), 4.5)]
  const orbit = { azimuth: 0, elevation: 0.71, scale: 1 }
  let mode = 'walk',
    day = 1,
    quality = 1,
    dirty = true,
    oldPos = new T.Vector3(),
    oldRotation = new T.Quaternion()
  const shadowFloor = new T.Mesh(new T.PlaneGeometry(180, 180), new T.ShadowMaterial({ opacity: 0.16 }))
  shadowFloor.rotation.x = -Math.PI / 2
  shadowFloor.position.y = -1.04
  shadowFloor.receiveShadow = true
  scene.add(shadowFloor)
  const bg = new T.Color('#f5f7f4')
  function resize(q = quality) {
    quality = q
    const w = innerWidth,
      h = innerHeight
    const dpr = quality === 0 ? 0.8 : quality === 2 ? 2 : mobile ? 1.45 : 1.5
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, dpr, Math.sqrt((quality === 2 ? 5e6 : 2.6e6) / (w * h))),
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    landscape.resize(w, h, quality)
    const size = quality === 0 ? 1024 : mobile && quality === 1 ? 2048 : 4096
    if (size !== sunlight.shadow.mapSize.x) {
      sunlight.shadow.mapSize.set(size, size)
      sunlight.shadow.map?.dispose()
      sunlight.shadow.map = null
    }
    invalidate()
    dirty = true
  }
  function setMode(m) {
    mode = m
    const model = m === 'model'
    layers.site.visible = !model
    shadowFloor.visible = model
    scene.background = model ? bg : null
    for (const layer of Object.values(layers))
      layer.traverse((m) => {
        if (m.material) {
          m.material.clippingPlanes = model ? section : null
          m.material.clipShadows = model
        }
      })
    camera.near = model ? 0.5 : 0.045
    dirty = true
    invalidate()
  }
  function light(time, cloud, glow) {
    const theta = ((time - 5.8) / 13.4) * Math.PI
    day = T.MathUtils.smoothstep(Math.sin(theta), -0.14, 0.19)
    const height = Math.max(0.07, Math.sin(theta))
    sun.set(-Math.cos(theta), height, 0.32).normalize()
    landscape.sky.day.value = day
    landscape.sky.cloud.value = cloud
    if (day < 0.01) sun.set(0.58, 0.72, -0.42).normalize()
    sunlight.position.copy(sun).multiplyScalar(54)
    sunlight.color
      .set('#ffbb77')
      .lerp(new T.Color('#fff4dc'), height)
      .lerp(new T.Color('#9ebffd'), 1 - day)
    sunlight.intensity = mix(0.58, 2.92 * (1 - cloud * 0.72), day)
    hemi.color.set('#a9c6ff').lerp(new T.Color('#deebff'), day)
    hemi.groundColor.set('#7561a3').lerp(new T.Color('#ffe3ca'), day)
    hemi.intensity = mix(0.37, 1.31 + cloud * 0.55, day)
    for (const l of lampLights) l.intensity = glow * mix(82, 7, day)
    layers.lamps.traverse((m) => {
      if (m.material?.isMeshBasicMaterial)
        m.material.color.set('#966f44').lerp(new T.Color('#fff9df'), glow)
    })
    scene.fog.color.set('#17274a').lerp(new T.Color('#fdf6eb'), day)
    layers.glass.traverse((m) => {
      if (m.material?.transparent) m.material.color.setScalar(0.18 + day * 0.82)
    })
    invalidate()
    dirty = true
  }
  let lastReflection = 0,
    refreshMirror = true
  function draw(p, t) {
    if (mode === 'plan') return
    const model = mode === 'model'
    const fov = model ? 36 : camera.aspect < 0.9 ? 82 : 67
    if (camera.fov !== fov || dirty) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (model) {
      const { azimuth: a, elevation: e, scale } = orbit
      const portrait = camera.aspect < 0.85
      const a0 = a + (portrait ? 0.13 : 0.94)
      const d = scale * (portrait ? Math.max(86, 69 / camera.aspect) : Math.max(76, 90 / camera.aspect))
      camera.position.set(
        Math.sin(a0) * Math.cos(e) * d,
        Math.sin(e) * d + 1,
        Math.cos(a0) * Math.cos(e) * d,
      )
      camera.lookAt(0, 1, 0)
      scene.fog.density = 0
    } else {
      camera.position.set(p.x, p.eye, p.z)
      camera.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
      scene.fog.density = 0.009
    }
    landscape.animate(t, mix(0.18, 1, day))
    const changed = dirty || !oldPos.equals(camera.position) || !oldRotation.equals(camera.quaternion)
    oldPos.copy(camera.position)
    oldRotation.copy(camera.quaternion)
    if (renderer.shadowMap.needsUpdate) {
      // Build the shadow map from the whole building before clipping reflections.
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    }
    if (!model) {
      refreshMirror ||= changed
      const update =
        dirty || (refreshMirror && t - lastReflection >= (quality === 2 ? 0 : mobile ? 0.056 : 0.032))
      if (update) {
        lastReflection = t
        refreshMirror = false
      }
      landscape.reflect(camera, quality !== 0, t, update)
    } else landscape.reflect(camera, false, t, false)
    renderer.render(scene, camera)
    dirty = false
  }
  function floorAt(x, y) {
    const ray = new T.Raycaster()
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0)), new T.Vector3())
  }
  function cut(h) {
    section[0].constant = h
    dirty = true
    invalidate()
  }
  resize()
  setMode(mode)
  return { layers, draw, setMode, light, resize, cut, orbit, floorAt, invalidate }
}
