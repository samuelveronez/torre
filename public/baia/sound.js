import { harborMix } from './routes.js'
import { panel } from './panels.js'
import { button, element, icon } from './views.js'

// Síntese local original. Nenhuma gravação, microfone ou serviço de áudio.
export const mixes = {
  map: [0.37, 0.09],
  street: [0.11, 0.34],
  room: [0.025, 0.06],
}

export function preferences(storage) {
  try {
    const value = JSON.parse(storage.getItem('baia.som.v1'))
    if (Number.isInteger(value?.volume) && value.volume >= 0 && value.volume <= 100)
      return { volume: value.volume, cues: value.cues === true }
  } catch {}
  return { volume: 35, cues: false }
}

function ambience(ctx, master, frequency, pace) {
  const source = ctx.createBufferSource()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  source.buffer = buffer
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = 0.72
  const swell = ctx.createGain()
  swell.gain.value = 0.65
  for (const rate of [pace, pace * 1.61]) {
    const wave = ctx.createOscillator()
    wave.frequency.value = rate
    const depth = ctx.createGain()
    depth.gain.value = 0.16
    wave.connect(depth).connect(swell.gain)
    wave.start()
  }
  const level = ctx.createGain()
  level.gain.value = 0
  source.connect(filter).connect(swell).connect(level).connect(master)
  source.start()
  return level.gain
}

export function createSound(storage) {
  const prefs = preferences(storage)
  let enabled = false
  let night = false
  let harbor = mixes.map
  let scene = 'map'
  let ctx, master, layers, timer
  let revision = 0

  function mix() {
    if (!ctx) return
    const levels = scene === 'map' ? harbor : mixes[scene]
    layers.forEach((gain, i) => {
      const quiet = night && scene !== 'map' ? 0.64 : 1
      gain.cancelScheduledValues(ctx.currentTime)
      gain.setTargetAtTime(levels[i] * quiet, ctx.currentTime, 0.38)
    })
    master.gain.setTargetAtTime(enabled ? prefs.volume / 100 : 0, ctx.currentTime, 0.035)
  }

  function paint() {
    const control = document.querySelector('#sound')
    const audible = enabled && prefs.volume > 0
    if (control) {
      control.replaceChildren(icon(audible ? 'speaker' : 'silent'))
      control.title = control.ariaLabel = audible ? 'Som da Baía · ' + prefs.volume + '%' : 'Som da Baía · desligado'
    }
    const toggle = document.querySelector('#soundToggle')
    if (toggle) {
      toggle.textContent = enabled ? 'Desligar som' : 'Ativar som'
      toggle.ariaPressed = String(enabled)
    }
  }

  async function sync() {
    clearTimeout(timer)
    const version = ++revision
    try {
      if (document.hidden || !enabled) {
        mix()
        if (ctx && document.hidden) await ctx.suspend()
        else if (ctx) timer = setTimeout(() => ctx.suspend().catch(() => {}), 220)
      } else {
        if (!ctx) {
          ctx = new AudioContext()
          master = ctx.createGain()
          master.gain.value = 0
          master.connect(ctx.destination)
          layers = [ambience(ctx, master, 680, 0.13), ambience(ctx, master, 175, 0.075)]
        }
        await ctx.resume()
        if (revision === version) mix()
      }
    } catch {
      if (revision !== version) return
      enabled = false
      ctx?.close().catch(() => {})
      ctx = null
      const error = document.querySelector('#soundError')
      if (error) error.textContent = 'Áudio indisponível neste navegador.'
    }
    paint()
  }

  function save() {
    try { storage.setItem('baia.som.v1', JSON.stringify(prefs)) } catch {}
    mix()
    paint()
  }

  function open() {
    panel('Som da Baía', 'Água, rua e interiores')
    const dialog = document.querySelector('dialog')
    const box = element(dialog, 'div', 'sound-panel')
    button(box, '', () => {
      enabled = !enabled
      if (enabled && !prefs.volume) {
        volume.value = 35
        volume.oninput()
      }
      sync()
    }, 'primary').id = 'soundToggle'
    const label = element(box, 'label', '', 'Volume do som ')
    const output = element(label, 'output', '', prefs.volume + '%')
    const volume = element(label, 'input')
    volume.type = 'range'
    volume.value = prefs.volume
    volume.oninput = () => {
      prefs.volume = volume.valueAsNumber
      output.value = prefs.volume + '%'
      save()
    }
    const option = element(box, 'label', 'sound-cues', 'Ao concluir e desfazer')
    const check = element(option, 'input')
    check.type = 'checkbox'
    check.checked = prefs.cues
    check.onchange = () => {
      prefs.cues = check.checked
      save()
    }
    element(box, 'small', '', 'O som pausa em segundo plano e inicia desligado a cada visita.')
    element(box, 'span').id = 'soundError'
    document.querySelector('#soundError').role = 'status'
    paint()
  }

  document.addEventListener('visibilitychange', sync)
  return {
    environment(y, zoom, dark, x = 0.5) {
      const next = harborMix(y, zoom, dark)
      const district = Math.min(1, Math.max(-1, (x - 0.45) * 4)) * Math.min(1, Math.max(0, zoom - 1))
      next[1] *= 1 + district * 0.42
      next[0] *= 1 - district * 0.14
      if (night === dark && next.every((value, i) => Math.abs(value - harbor[i]) < 0.004)) return
      night = dark
      harbor = next
      mix()
    },
    mount(parent, mode) {
      scene = mode
      button(parent, '', open).id = 'sound'
      paint()
      mix()
    },
    cue(done) {
      if (!enabled || !prefs.cues || !prefs.volume || document.hidden || ctx?.state !== 'running') return
      const tones = done ? [523, 784] : [784, 523]
      tones.forEach((frequency, i) => {
        const start = ctx.currentTime + i * 0.085
        const tone = ctx.createOscillator()
        const gain = ctx.createGain()
        tone.frequency.value = frequency
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.105, start + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.29)
        tone.connect(gain).connect(master)
        tone.start(start)
        tone.stop(start + 0.3)
      })
    },
  }
}
