export const defaults = {
  cold: { intensity: 0.018, speed: 1, brightness: 1, label: 'Snowing or below 5 °C', color: '#ffffff', opening: 0.4 },
  storm: { intensity: 0.10, speed: 1, brightness: 1, label: 'Rain, storms or wind', color: '#468eff', opening: 0.74 },
  hot: { intensity: 0, speed: 1, brightness: 1, label: 'Hot (over 28 °C)', color: '#ff1000', opening: 1 },
  mild: { intensity: 0.12, speed: 0.5, brightness: 1, label: 'A normal sunny day', color: '#ff7900', opening: 1 },
}
export type WeatherState = keyof typeof defaults
export const order = Object.keys(defaults) as WeatherState[]
export const studio = () => null

function petalOffset(state: WeatherState, seconds: number) {
  switch (state) {
    case 'cold':
      return Math.sin(32 * seconds)
    case 'storm':
      return 0
    case 'hot':
    case 'mild':
      return Math.cos(1.4 * seconds) - 1
  }
}

export const weatherEmoji = { cold: '❄️', storm: '🌧️', hot: '🔥', mild: '🌤️' }

type Cue = typeof defaults[WeatherState]
export const storageKey = 'weather-flower-settings-v1'

export function loadCues(): typeof defaults {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!saved) return defaults
    const cues = { ...defaults }
    for (const state of order) {
      const cue = saved[state]
      if (!cue || !/^#[0-9a-f]{6}$/i.test(cue.color)) return defaults
      if (![cue.opening, cue.intensity, cue.speed, cue.brightness].every(Number.isFinite)) return defaults
      cues[state] = { ...cue, label: defaults[state].label }
    }
    return cues
  } catch {
    return defaults
  }
}

export function readFlower(state: WeatherState, cue: Cue, paused: boolean) {
  const offset = paused ? 0 : cue.intensity * petalOffset(state, performance.now() / 1000 * cue.speed)
  return {
    health: 1, pulse: 0, listening: false, voice: 0,
    fixedFlowerCenter: true,
    petalRain: state === 'storm' ? { speed: paused ? 0 : cue.speed, intensity: cue.intensity } : undefined,
    headOpenness: Math.max(0, Math.min(1, cue.opening + offset)),
    flowerLightColor: cue.color,
    flowerCenterGlow: cue.brightness,
  }
}
