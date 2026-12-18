// Synthesized water, wind and occasional birdsong. Create the audio graph only on user input.
export function ambience() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0.0001
  master.connect(ctx.destination)
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate)
  for (let j = 0; j < 2; j++) {
    const data = buffer.getChannelData(j)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  function noise(frequency, volume, drift) {
    const src = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      level = ctx.createGain()
    src.buffer = buffer
    src.loop = true
    band.type = 'bandpass'
    band.frequency.value = frequency
    band.Q.value = 0.86
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain()
    depth.gain.value = frequency * 0.23
    lfo.frequency.value = drift
    lfo.connect(depth).connect(band.frequency)
    level.gain.value = volume
    src.connect(band).connect(level).connect(master)
    src.start()
    lfo.start()
    return level
  }
  noise(275, 0.105, 0.088)
  const water = noise(2700, 0.045, 0.34)
  function bird() {
    if (ctx.state !== 'running') return
    const f = 1550 + Math.random() * 850
    for (let i = 0; i < 3; i++) {
      const time = ctx.currentTime + i * 0.164
      const gain = ctx.createGain(),
        tone = ctx.createOscillator()
      tone.frequency.setValueAtTime(f * 0.72, time)
      tone.frequency.exponentialRampToValueAtTime(f * 1.2, time + 0.074)
      tone.frequency.exponentialRampToValueAtTime(f * 0.9, time + 0.121)
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(0.009, time + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.00001, time + 0.13)
      tone.connect(gain).connect(master)
      tone.start(time)
      tone.stop(time + 0.14)
    }
  }
  let timer
  return {
    set(on) {
      clearTimeout(timer)
      if (on) ctx.resume()
      master.gain.setTargetAtTime(on ? 0.68 : 0.00001, ctx.currentTime, 0.12)
      if (!on) timer = setTimeout(() => ctx.suspend(), 650)
    },
    update(dist, enabled) {
      water.gain.setTargetAtTime(enabled ? 0.02 + 0.14 / (1 + 0.28 * dist) : 0, ctx.currentTime, 0.28)
    },
    bird,
  }
}
