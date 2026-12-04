export type SimulationErrorCode = 'invalid-configuration' | 'invalid-reference' | 'invalid-history'
  | 'invalid-state' | 'invalid-interval' | 'policy-failure' | 'disposed' | 'reentrant-update'

export class SimulationError extends Error {
  readonly code: SimulationErrorCode

  constructor(code: SimulationErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'SimulationError'
    this.code = code
  }
}

export function validatePlaybackInterval(interval: number): void {
  if (!Number.isSafeInteger(interval) || interval < 1 || interval > 0x7fffffff) {
    throw new SimulationError('invalid-interval', 'Playback interval must be an integer from 1 to 2147483647 milliseconds')
  }
}
