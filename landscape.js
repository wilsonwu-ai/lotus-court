import * as T from './vendor/three.js'

const TAU = Math.PI * 2
function texture(size, draw, srgb = true) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new T.CanvasTexture(c)
  if (srgb) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return t
}

function stone() {
  return texture(1024, (ctx, n) => {
    let seed = 1987
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const data = ctx.createImageData(n, n)
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++) {
        const i = (y * n + x) * 4
        const vein =
          x * 0.031 +
          Math.sin(y * 0.033 + x * 0.017) +
          y * 0.017 +
          0.2 * Math.sin(y * 0.14 + x * 0.05) +
          0.05 * Math.cos(x * 0.34)
        const k =
          random() * 9 +
          4 * Math.cos(vein) -
          11 * Math.pow(Math.abs(Math.cos(vein)), 45) +
          4 * Math.cos(x * 0.08 + y * 0.03)
        data.data.set([222 + k, 211 + k, 196 + k, 255], i)
      }
    ctx.putImageData(data, 0, 0)
    for (let x = 0; x < n; x += 256)
      for (let y = 0; y < n; y += 256) {
        ctx.fillStyle = 'rgba(90,60,25,' + random() * 0.07 + ')'
        ctx.fillRect(x, y, 256, 256)
        ctx.strokeStyle = '#8f786883'
        ctx.lineWidth = 1.8
        ctx.strokeRect(x, y, 256, 256)
        ctx.strokeStyle = '#fff9'
        ctx.lineWidth = 1
        ctx.strokeRect(x + 1.7, y + 1.7, 253, 253)
      }
  })
}

function inlay() {
  const m = texture(1024, (ctx, n) => {
    ctx.fillStyle = '#523823'
    ctx.fillRect(0, 0, n, n)
    for (const [size, color] of [
      [0.96, '#d8af60'],
      [0.9, '#f4e6ca'],
      [0.78, '#af8148'],
      [0.76, '#245654'],
    ]) {
      ctx.fillStyle = color
      ctx.fillRect(((1 - size) * n) / 2, 0, size * n, n)
    }
    ctx.translate(512, 512)
    for (let k = 0; k < 8; k++) {
      ctx.rotate(TAU / 8)
      ctx.fillStyle = '#e4bf71'
      ctx.beginPath()
      ctx.moveTo(0, -348)
      ctx.quadraticCurveTo(188, -130, 0, -38)
      ctx.quadraticCurveTo(-188, -130, 0, -348)
      ctx.fill()
      ctx.fillStyle = k % 2 ? '#982e22' : '#fff2db'
      ctx.beginPath()
      ctx.ellipse(0, -193, 55, 118, 0, 0, TAU)
      ctx.fill()
    }
    ctx.fillStyle = '#d8af60'
    ctx.beginPath()
    ctx.arc(0, 0, 85, 0, TAU)
    ctx.fill()
  })
  m.repeat.y = 110
  return m
}

function skyDome(env, sun) {
  const uniforms = { sun: { value: sun }, day: { value: 1 }, cloud: { value: 0.2 } }
  const sky = new T.Mesh(
    new T.SphereGeometry(225, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 dir;
    void main(){dir=position-cameraPosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
    uniform vec3 sun; uniform float day; uniform float cloud;
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec3 v=normalize(dir);
      float h=max(v.y,0.);
      float s=max(0.,dot(sun,v));
      vec3 haze=mix(vec3(1.2,.71,.44),vec3(.88,.927,.98),smoothstep(.18,.59,sun.y));
      vec3 c=mix(haze,vec3(.085,.36,.72),pow(min(h*1.4,1.),.48));
      vec2 q=3.*v.xz/max(.02,h);
      float f=.55*noise(q)+.25*noise(q*2.3)+.13*noise(q*5.)+.07*noise(q*12.);
      c=mix(c,vec3(1.03,.99,.97),smoothstep(.61-cloud*.25,.78,f)*smoothstep(.01,.16,h));
      c+=vec3(1.,.78,.47)*(pow(s,18.)*.23+pow(s,264.)*.65+smoothstep(.9995,.9998,s));
      vec3 night=mix(vec3(.07,.11,.2),vec3(.003,.009,.045),smoothstep(0.,.6,h));
      night+=smoothstep(.997,1.,hash(floor(v.xz/(h+.1)*330.)))*.67;
      gl_FragColor=vec4(mix(night,c,day),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sky.renderOrder = -10
  env.add(sky)
  for (let j = 0; j < 3; j++) {
    const g = new T.BufferGeometry(),
      pos = [],
      ind = []
    for (let i = 0; i <= 460; i++) {
      const a = (i * TAU) / 460,
        r = 80 + j * 39
      const y =
        3 +
        4 * j +
        (1 + j * 0.5) *
          (2 * Math.sin(9 * a + j) +
            1.8 * Math.sin(14 * a + 2 * j) +
            Math.sin(22 * a) +
            0.55 * Math.sin(40 * a) +
            0.3 * Math.cos(97 * a) +
            0.35 * Math.sin(153 * a))
      for (const height of [-3, y]) pos.push(Math.cos(a) * r, height, Math.sin(a) * r)
      const k = 2 * i
      if (i) ind.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(ind)
    g.computeVertexNormals()
    env.add(
      new T.Mesh(
        g,
        new T.MeshLambertMaterial({ color: ['#557671', '#709594', '#98b7c1'][j], side: T.DoubleSide }),
      ),
    )
  }
  return uniforms
}

export function buildLandscape(layers, renderer, scene, sun, mobile) {
  const { site, foundation, details, water, structure } = layers
  const sky = skyDome(site, sun)
  const material = (color, opts = {}) => new T.MeshStandardMaterial({ color, ...opts })
  function mesh(parent, geo, mat, x, y, z, casts = false) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = casts
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (p, m, x, y, z, w, h, d, c = false) => mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z, c)
  const plane = (p, m, x, y, z, w, d) => {
    const a = mesh(p, new T.PlaneGeometry(w, d), m, x, y, z)
    a.rotation.x = -Math.PI / 2
    return a
  }
  const ivory = material('#edddbf'),
    travertine = material('#b59e7d'),
    gold = material('#d6a64f', { roughness: 0.32, metalness: 0.28 }),
    jade = material('#206363')
  box(foundation, travertine, 0, -0.53, 0, 28, 1, 43)
  box(foundation, ivory, 0, -0.135, 0, 28.1, 0.22, 43.1)
  const marble = stone()
  marble.repeat.set(7, 10.75)
  plane(
    foundation,
    material('#fffdfa', { map: marble, roughness: 0.54, bumpMap: marble, bumpScale: 0.02 }),
    0,
    0,
    0,
    28,
    43,
  )
  const band = material('#ffffff', { map: inlay() })
  for (let s of [-1, 1]) {
    for (let x of [5.63, 8.48, 12.92]) plane(details, band, x * s, 0.007, 0, 0.185, 42.95)
    for (let z of [19.1, 20.76]) {
      const line = plane(details, band, 0, 0.008, s * z, 0.135, 27.8)
      line.rotateZ(Math.PI / 2)
    }
    for (let k = -1; k <= 1; k++) {
      const medallion = mesh(
        details,
        new T.CircleGeometry(1.02, 64),
        new T.MeshStandardMaterial({ map: band.map.clone() }),
        s * 7,
        0.011,
        k * 12,
      )
      medallion.material.map.repeat.set(1, 1)
      medallion.rotation.x = -Math.PI / 2
      const rim = mesh(details, new T.RingGeometry(1.07, 1.1, 64), gold, s * 7, 0.013, k * 12)
      rim.rotation.x = -Math.PI / 2
    }
  }
  const aoMap = texture(128, (c, n) => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#170f03da')
    gradient.addColorStop(0.43, '#24190c70')
    gradient.addColorStop(0.75, '#36250819')
    gradient.addColorStop(1, '#0000')
    c.fillStyle = gradient
    c.fillRect(0, 0, n, n)
  })
  const ao = new T.MeshBasicMaterial({ map: aoMap, transparent: true, depthWrite: false })
  const shadeGeo = new T.PlaneGeometry(3.4, 3.4)
  shadeGeo.rotateX(-Math.PI / 2)
  const shades = new T.InstancedMesh(shadeGeo, ao, 32)
  let count = 0
  for (let x of [-13.5, -4.5, 4.5, 13.5])
    for (let z = -21; z <= 21; z += 6)
      shades.setMatrixAt(count++, new T.Matrix4().makeTranslation(x, 0.017, z))
  structure.add(shades)

  // One mirrored view serves all three pools. Ripples perturb its projected coordinates.
  const target = new T.WebGLRenderTarget(640, 400, { minFilter: T.LinearFilter })
  const mirror = new T.PerspectiveCamera()
  const uniforms = {
    refl: { value: target.texture },
    clock: { value: 0 },
    light: { value: 1 },
    isLake: { value: 0 },
    size: { value: new T.Vector2() },
    enableMirror: { value: 1 },
  }
  const surface = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec3 vWorld;
    void main(){vec4 pos=modelMatrix*vec4(position,1.0);vWorld=pos.xyz;gl_Position=projectionMatrix*viewMatrix*pos;}`,
    fragmentShader: `
    varying vec3 vWorld;
    uniform sampler2D refl; uniform float clock,light,isLake,enableMirror;uniform vec2 size;
    void main(){
      vec2 uv=gl_FragCoord.xy/size;
      vec2 p=vWorld.xz;
      float t=clock;
      float a=sin(p.x*19.+p.y*8.+sin(p.x*6.+p.y*23.+t)*1.9+t*2.);
      float b=cos(p.y*39.+p.x*13.+sin(p.y*9.+t)*3.+t*1.6);
      float r=sin(length(p)*25.-4.*t)*exp(-.24*length(p));
      float f=abs(normalize(cameraPosition-vWorld).y);
      vec2 duv=vec2(a+.5*b,2.*b+2.*a+r*4.)*.0033;
      vec3 reflection=texture2D(refl,vec2(uv.x,1.-uv.y)+duv).rgb;
      vec3 color=mix(vec3(.012,.225,.203),vec3(.028,.46,.428),min(1.,f*2.+.14+a*.035));
      color+=.10*pow(abs(.5*a+.5*b),9.)+.2*max(0.,r);
      color*=light;
      color=mix(color,reflection*vec3(.88,1.,.97),enableMirror*mix(.82,.16,pow(f,.51)));
      if(isLake>.5)color=mix(light*vec3(.10,.33,.44),light*vec3(.53,.76,.85),clamp(length(p)/110.+b*.05,0.,1.));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
  })
  const lake = new T.ShaderMaterial({
    vertexShader: surface.vertexShader,
    fragmentShader: surface.fragmentShader,
  })
  lake.uniforms = { ...uniforms, isLake: { value: 1 }, refl: { value: null } }
  plane(site, lake, 0, -0.87, 0, 390, 390)
  const pools = new T.Group()
  water.add(pools)
  const waterline = 0.105
  for (let s of [-1, 1]) {
    const z = s * 11
    box(foundation, jade, 0, 0.013, z, 6.94, 0.02, 13.64)
    plane(pools, surface, 0, waterline, z, 6.94, 13.64)
    for (let side of [-1, 1]) {
      for (const [x, zz, w, d] of [
        [side * 3.59, z, 0.28, 14.16],
        [0, z + side * 6.94, 6.9, 0.28],
      ]) {
        box(foundation, travertine, x, 0.11, zz, w, 0.22, d, true)
        box(details, gold, x, 0.195, zz, w + 0.025, 0.037, d + 0.025)
        box(foundation, ivory, x, 0.25, zz, w + 0.07, 0.08, d + 0.07, true)
      }
    }
  }
  const disk = (parent, r, mat, y) => {
    const c = mesh(parent, new T.CircleGeometry(r, 96), mat, 0, y, 0)
    c.rotation.x = -Math.PI / 2
    return c
  }
  disk(foundation, 2.65, jade, 0.022)
  disk(pools, 2.655, surface, waterline)
  function ring(r, y, t, mat, parent = details) {
    mesh(parent, new T.TorusGeometry(r, t, 10, 96), mat, 0, y, 0, true).rotation.x = Math.PI / 2
  }
  ring(2.74, 0.12, 0.155, ivory, foundation)
  ring(2.74, 0.258, 0.092, ivory, foundation)
  ring(2.74, 0.31, 0.048, gold)
  function carve(profile, mat) {
    mesh(
      details,
      new T.LatheGeometry(
        profile.map((pt) => new T.Vector2(...pt)),
        64,
      ),
      mat,
      0,
      0,
      0,
      true,
    )
  }
  carve(
    [
      [0, 0],
      [0.82, 0],
      [0.8, 0.25],
      [0.7, 0.34],
      [0.48, 0.41],
      [0.28, 0.75],
      [0.34, 0.87],
      [0.7, 1.03],
      [1.14, 1.18],
      [1.21, 1.35],
      [1.1, 1.32],
      [0.39, 1.18],
      [0.21, 1.25],
      [0.16, 1.72],
      [0.34, 1.95],
      [0.66, 2.04],
      [0.68, 2.16],
      [0.53, 2.13],
      [0.15, 2.08],
      [0.08, 2.36],
      [0, 2.45],
    ],
    ivory,
  )
  for (const [r, y, t] of [
    [0.72, 0.32, 0.04],
    [0.33, 0.83, 0.05],
    [1.19, 1.33, 0.04],
    [0.2, 1.76, 0.04],
    [0.67, 2.13, 0.038],
    [0.1, 2.32, 0.028],
  ])
    ring(r, y, t, gold)
  const spray = new T.BufferGeometry(),
    drops = new Float32Array(3 * 860)
  spray.setAttribute('position', new T.BufferAttribute(drops, 3))
  const drop = texture(32, (ctx, n) => {
    const grad = ctx.createRadialGradient(15, 15, 1, 16, 16, 15)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(0.6, '#f7ffffbf')
    grad.addColorStop(1, '#fff0')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, n, n)
  })
  const jet = new T.Points(
    spray,
    new T.PointsMaterial({
      map: drop,
      size: 0.043,
      color: '#e7ffff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  )
  jet.frustumCulled = false
  water.add(jet)
  function animate(t, amount) {
    uniforms.clock.value = t
    uniforms.light.value = amount
    jet.material.opacity = 0.34 + amount * 0.46
    for (let i = 0; i < 860; i++) {
      const high = i < 320,
        angle = ((i % 16) * TAU) / 16 + (high ? 0.19 : 0)
      const v = (i * 0.618033989 + t * (high ? 1.83 : 1.34)) % 1
      const radius = (high ? 0.65 : 1.18) + v * (high ? 0.46 : 0.76) + 0.021 * Math.sin(i * 29 + t)
      const h = (high ? 2.14 : 1.32) + 0.29 * v - (high ? 1.17 : 1.49) * v * v
      drops.set([Math.cos(angle) * radius, h, Math.sin(angle) * radius], i * 3)
    }
    spray.attributes.position.needsUpdate = true
  }
  const mirrorClip = [new T.Plane(new T.Vector3(0, 1, 0), -waterline)]
  let prevTime = -1
  function reflect(camera, enable, t, changed) {
    renderer.getDrawingBufferSize(uniforms.size.value)
    uniforms.enableMirror.value = enable ? 1 : 0
    if (!enable || !water.visible || (!changed && prevTime > 0)) return
    prevTime = t
    mirror.copy(camera)
    mirror.position.y = 2 * waterline - camera.position.y
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
    const oldClipping = renderer.clippingPlanes
    renderer.clippingPlanes = mirrorClip
    pools.visible = false
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    pools.visible = true
    renderer.clippingPlanes = oldClipping
  }
  function resize(w, h, quality) {
    const mw = Math.min(quality === 2 ? 1080 : mobile ? 430 : 720, w)
    target.setSize(mw, Math.round((mw * h) / w))
  }
  return { sky, animate, reflect, resize }
}
