export interface ScrambleConfig {
  readonly charIntervalMs: number
  readonly baseDurationMs: number
  readonly perCharDurationMs: number
  readonly minDurationMs: number
  readonly maxDurationMs: number
  readonly lockJitterMs: number
  readonly symbolChance: number
  readonly uppercasePool: string
  readonly lowercasePool: string
  readonly digitPool: string
  readonly symbolPool: string
}

/**
 * Timing constants tuned from 30 fps frame inspection of reference/text-scramble.mp4:
 * - Character change steps occur every ~33-67 ms (~45 ms average).
 * - Word resolve durations scale cleanly with character count across ~433-567 ms
 *   and longer stat labels cap cleanly at 800 ms.
 */
export const SCRAMBLE_CONFIG: ScrambleConfig = {
  charIntervalMs: 45,
  baseDurationMs: 380,
  perCharDurationMs: 28,
  minDurationMs: 450,
  maxDurationMs: 800,
  lockJitterMs: 120,
  symbolChance: 0.3,
  uppercasePool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercasePool: 'abcdefghijklmnopqrstuvwxyz',
  digitPool: '0123456789',
  symbolPool: '!@#$%^&*+_()|?',
}

export interface ScrambleSessionOptions {
  config?: ScrambleConfig
  random?: () => number
  now?: () => number
  reducedMotion?: boolean
  startTimeMs?: number
}

export interface ScrambleFrame {
  text: string
  segments: readonly string[]
  isComplete: boolean
  locked: readonly boolean[]
}

export interface ScrambleSession {
  readonly targetText: string
  readonly segments: readonly string[]
  readonly durationMs: number
  readonly lockTimesMs: readonly number[]
  readonly config: ScrambleConfig
  frameAt(elapsedMs: number): ScrambleFrame
  step(): ScrambleFrame
}

const WHITESPACE_RE = /^\s+$/u
const UPPERCASE_RE = /^\p{Lu}/u
const LOWERCASE_RE = /^\p{Ll}/u
const DIGIT_RE = /^[\p{Nd}0-9]/u

/**
 * Splits a string into user-perceived graphemes using Intl.Segmenter when available,
 * falling back cleanly to Array.from for environments without Segmenter support.
 */
export function splitGraphemes(text: string): string[] {
  if (text.length === 0) {
    return []
  }
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    const result: string[] = []
    for (const part of segmenter.segment(text)) {
      result.push(part.segment)
    }
    return result
  }
  return Array.from(text)
}

/**
 * Computes total scramble duration via clamp(450, 380 + 28 * count, 800).
 * Empty strings return 0 so no animation is scheduled.
 */
export function computeScrambleDuration(
  characterCount: number,
  config: ScrambleConfig = SCRAMBLE_CONFIG
): number {
  if (characterCount <= 0) {
    return 0
  }
  const raw = config.baseDurationMs + config.perCharDurationMs * characterCount
  return Math.min(config.maxDurationMs, Math.max(config.minDurationMs, raw))
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value >= 1) return 0.9999999
  return value
}

function pickFromPool(
  target: string,
  config: ScrambleConfig,
  random: () => number,
  prevChar: string | undefined
): string {
  const roll = clampUnit(random())
  const primaryPool = UPPERCASE_RE.test(target)
    ? config.uppercasePool
    : LOWERCASE_RE.test(target)
      ? config.lowercasePool
      : DIGIT_RE.test(target)
        ? config.digitPool
        : config.symbolPool

  const chosenSource = roll < config.symbolChance ? config.symbolPool : primaryPool
  const poolChars = Array.from(chosenSource)
  const withoutTarget = poolChars.filter((ch) => ch !== target)
  const candidates =
    withoutTarget.length > 0
      ? withoutTarget
      : Array.from(config.symbolPool).filter((ch) => ch !== target)

  const varied =
    prevChar !== undefined && candidates.length > 1
      ? candidates.filter((ch) => ch !== prevChar)
      : candidates

  const pickList = varied.length > 0 ? varied : candidates
  if (pickList.length === 0) {
    return target
  }
  const idx = Math.floor(clampUnit(random()) * pickList.length)
  return pickList[idx] ?? pickList[0] ?? target
}

/**
 * Builds an immutable, pure scramble session whose frame output depends solely on
 * elapsed time, with injected random() and now() for deterministic unit testing.
 */
export function createScrambleSession(
  text: string,
  options: ScrambleSessionOptions = {}
): ScrambleSession {
  const config = options.config ?? SCRAMBLE_CONFIG
  const random = options.random ?? Math.random
  const now = options.now ?? (() => performance.now())
  const reducedMotion = options.reducedMotion ?? false

  const segments = splitGraphemes(text)
  const length = segments.length

  if (length === 0 || reducedMotion) {
    const staticLocked = segments.map(() => true)
    return {
      targetText: text,
      segments,
      durationMs: 0,
      lockTimesMs: segments.map(() => 0),
      config,
      frameAt: () => ({
        text,
        segments,
        isComplete: true,
        locked: staticLocked,
      }),
      step: () => ({
        text,
        segments,
        isComplete: true,
        locked: staticLocked,
      }),
    }
  }

  let lastScrambleIdx = -1
  const isWhitespace: boolean[] = new Array<boolean>(length)
  for (let i = 0; i < length; i += 1) {
    const seg = segments[i] ?? ''
    const ws = WHITESPACE_RE.test(seg)
    isWhitespace[i] = ws
    if (!ws) {
      lastScrambleIdx = i
    }
  }

  if (lastScrambleIdx === -1) {
    const staticLocked = segments.map(() => true)
    return {
      targetText: text,
      segments,
      durationMs: 0,
      lockTimesMs: segments.map(() => 0),
      config,
      frameAt: () => ({
        text,
        segments,
        isComplete: true,
        locked: staticLocked,
      }),
      step: () => ({
        text,
        segments,
        isComplete: true,
        locked: staticLocked,
      }),
    }
  }

  const durationMs = computeScrambleDuration(length, config)
  const lockTimesMs = new Array<number>(length)
  const baseStart = Math.min(durationMs - 1, Math.max(config.charIntervalMs * 2, durationMs * 0.28))
  const maxJitter = Math.min(config.lockJitterMs, Math.max(0, durationMs - baseStart - 1))
  const baseSpan = Math.max(0, durationMs - maxJitter - baseStart)

  for (let i = 0; i < length; i += 1) {
    if (isWhitespace[i]) {
      lockTimesMs[i] = 0
    } else if (i === lastScrambleIdx) {
      lockTimesMs[i] = durationMs
    } else if (i > lastScrambleIdx) {
      lockTimesMs[i] = 0
    } else {
      const progress = lastScrambleIdx > 0 ? i / lastScrambleIdx : 0
      const baseTime = baseStart + progress * baseSpan
      const jitter = clampUnit(random()) * maxJitter
      lockTimesMs[i] = Math.min(durationMs - 1, Math.max(config.charIntervalMs, baseTime + jitter))
    }
  }

  const intervalMs = Math.max(1, config.charIntervalMs)
  const tickCount = Math.max(1, Math.ceil(durationMs / intervalMs))
  const tickFrames: string[][] = new Array<string[]>(tickCount)

  for (let tick = 0; tick < tickCount; tick += 1) {
    const row = new Array<string>(length)
    const prevRow = tick > 0 ? tickFrames[tick - 1] : undefined
    for (let i = 0; i < length; i += 1) {
      const seg = segments[i] ?? ''
      if (isWhitespace[i]) {
        row[i] = seg
      } else {
        row[i] = pickFromPool(seg, config, random, prevRow?.[i])
      }
    }
    tickFrames[tick] = row
  }

  const startTimeMs = options.startTimeMs ?? now()

  const frameAt = (elapsedMs: number): ScrambleFrame => {
    const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0
    if (safeElapsed >= durationMs) {
      return {
        text,
        segments,
        isComplete: true,
        locked: segments.map(() => true),
      }
    }

    const tick = Math.min(tickCount - 1, Math.floor(safeElapsed / intervalMs))
    const row = tickFrames[tick] ?? segments
    const frameSegments = new Array<string>(length)
    const locked = new Array<boolean>(length)

    for (let i = 0; i < length; i += 1) {
      const seg = segments[i] ?? ''
      const slotLock = lockTimesMs[i] ?? durationMs
      const isLocked = Boolean(isWhitespace[i]) || safeElapsed >= slotLock
      locked[i] = isLocked
      frameSegments[i] = isLocked ? seg : (row[i] ?? seg)
    }

    return {
      text: frameSegments.join(''),
      segments: frameSegments,
      isComplete: false,
      locked,
    }
  }

  return {
    targetText: text,
    segments,
    durationMs,
    lockTimesMs,
    config,
    frameAt,
    step: () => frameAt(now() - startTimeMs),
  }
}
