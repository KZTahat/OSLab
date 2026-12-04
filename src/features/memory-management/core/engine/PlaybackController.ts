import { SimulationEngine } from './SimulationEngine'
import { SimulationError, validatePlaybackInterval } from './SimulationError'

/** Schedule asynchronously once and return an idempotent cancellation function. */
export interface PlaybackScheduler {
  schedule(callback: () => void, delayMs: number): () => void
}

const timerScheduler: PlaybackScheduler = {
  schedule(callback, delayMs) {
    const handle = setTimeout(callback, delayMs)

    return () => { clearTimeout(handle) }
  },
}

export class PlaybackController {
  #engine: SimulationEngine
  #scheduler: PlaybackScheduler
  #unsubscribe: () => void
  #release: () => void
  #cancel: (() => void) | undefined
  #generation = 0
  #sessionId: number
  #interval: number
  #disposed = false
  #error: unknown = null

  constructor(engine: SimulationEngine, scheduler: PlaybackScheduler = timerScheduler) {
    this.#engine = engine
    this.#scheduler = scheduler
    this.#sessionId = engine.snapshot().sessionId
    this.#interval = engine.snapshot().configuration?.playbackIntervalMs ?? 500
    this.#release = engine.attachPlayback()
    this.#unsubscribe = engine.subscribe((snapshot) => {
      if (snapshot.sessionId !== this.#sessionId) {
        this.#sessionId = snapshot.sessionId
        this.#interval = snapshot.configuration?.playbackIntervalMs ?? 500
        this.#error = null
      }

      this.#synchronize()
    })
  }

  start(): void {
    this.#assertActive()

    if (this.#engine.snapshot().status !== 'running') {
      this.#error = null
      this.#engine.startPlayback()
    }
  }

  pause(): void {
    this.#assertActive()
    this.#engine.pausePlayback()
  }

  resume(): void {
    this.#assertActive()

    if (!this.#engine.getCapabilities().canResume) {
      throw new SimulationError('invalid-state', 'Resume requires a paused sequence at its latest position')
    }

    this.start()
  }

  /** Stop cancels timing and retains progress; restart/reset belong to the engine. */
  stop(): void {
    this.pause()
  }

  setInterval(intervalMs: number): void {
    this.#assertActive()
    validatePlaybackInterval(intervalMs)
    this.#interval = intervalMs
    this.#synchronize()
  }

  getInterval(): number {

    return this.#interval
  }

  getLastError(): unknown {

    return this.#error
  }

  dispose(): void {
    if (this.#disposed) {
      return
    }

    // Pause before detaching so no running status is left without a scheduler.
    if (!this.#engine.snapshot().disposed) {
      this.#engine.pausePlayback()
    }

    this.#disposed = true
    this.#invalidate()
    this.#unsubscribe()
    this.#release()
  }

  #synchronize(): void {
    this.#invalidate()
    const snapshot = this.#engine.snapshot()

    if (this.#disposed || snapshot.disposed || snapshot.status !== 'running') {
      return
    }

    const generation = this.#generation
    const sessionId = snapshot.sessionId
    this.#cancel = this.#scheduler.schedule(() => {
      if (generation !== this.#generation || sessionId !== this.#engine.snapshot().sessionId || this.#disposed) {
        return
      }

      // Invalidate even if a broken scheduler invokes a one-shot callback twice.
      this.#invalidate()

      try {
        this.#engine.next()
      } catch (error) {
        this.#error = error
        this.#engine.pausePlayback()
      }
    }, this.#interval)
  }

  #invalidate(): void {
    this.#generation += 1
    this.#cancel?.()
    this.#cancel = undefined
  }

  #assertActive(): void {
    if (this.#disposed || this.#engine.snapshot().disposed) {
      throw new SimulationError('disposed', 'Playback controller or engine has been disposed')
    }
  }
}
