/**
 * Shared state model. Plant and orb read exactly these values;
 * only the visuals differ.
 */
export interface TwinState {
  /** 0–1: the object's energy. Never below `healthFloor`. */
  health: number
  /** 0–1: jumps to 1 on a partner signal, eases back to 0. */
  pulse: number
  /** Mic currently hears speech. */
  listening: boolean
  /**
   * 0–1: how loud the person is speaking right now, relative to their
   * calibration (normal speech ≈ 0.6). Drives visuals only, not health.
   */
  voice: number
  /** Weather presence controls the petals independently of plant health. */
  headOpenness?: number
  fixedFlowerCenter?: boolean
  petalRain?: { speed: number; intensity: number }
  /** 0–1: strength of the close-range petal shake. */
  petalShake?: number
  /** Emissive intensity for the center of the live flower. */
  flowerLightColor?: string
  flowerCenterGlow?: number
  /** 0–1: base glow during an intro voiceover cue. */
  flowerEmphasis?: number
}
