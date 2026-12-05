import { PlaybackController } from '../core/engine/PlaybackController'
import { SimulationEngine } from '../core/engine/SimulationEngine'
import type {
  SimulationConfiguration,
  SimulationSnapshot,
  SimulationStep,
} from '../core/engine/SimulationState'
import type { PageReference } from '../core/models/Page'

export interface Presentation {
  readonly step: SimulationStep
  readonly eventIndex: number
}

export interface SimulatorView {
  readonly simulation: SimulationSnapshot
  readonly presentation: Presentation | null
  readonly error: string | null
}

/** Presentation timers never execute policies. Only PlaybackController advances automatically. */
export class SimulatorSession {
  readonly engine: SimulationEngine
  #controller: PlaybackController | null = null
  #unsubscribe: (() => void) | null = null
  #listeners = new Set<() => void>()
  #view: SimulatorView
  #timer: ReturnType<typeof setTimeout> | undefined
  #pendingPlayback: (() => void) | null = null
  #generation = 0
  #interval = 500
  #reducedMotion = false

  constructor(configuration: SimulationConfiguration) {
    this.engine = new SimulationEngine(configuration)
    this.#view = { simulation: this.engine.snapshot(), presentation: null, error: null }
  }

  getSnapshot = (): SimulatorView => this.#view

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)

    return () => {
      this.#listeners.delete(listener)
    }
  }

  /** Reconnectable for React Strict Mode's setup / cleanup / setup cycle. */
  connect(): () => void {
    this.#unsubscribe = this.engine.subscribe((simulation) => {
      const previous = this.#view.simulation
      const freshStep =
        simulation.sessionId === previous.sessionId &&
        simulation.liveStepNumber > previous.liveStepNumber
      let presentation = this.#view.presentation

      if (
        simulation.sessionId !== previous.sessionId ||
        (simulation.historyPosition !== previous.historyPosition && !freshStep)
      ) {
        this.#cancelAnimation()
        presentation = null
      }

      if (freshStep && simulation.latestStep && !this.#reducedMotion) {
        presentation = { step: simulation.latestStep, eventIndex: 0 }
      }

      this.#view = { simulation, presentation, error: null }
      this.#emit()

      if (freshStep && presentation) {
        this.#advanceAnimation()
      }
    })
    this.#controller = new PlaybackController(this.engine, {
      schedule: (callback, delay) => {
        let cancelled = false
        let timer: ReturnType<typeof setTimeout> | undefined
        const start = () => {
          if (!cancelled) timer = setTimeout(callback, delay)
        }

        if (this.#view.presentation) this.#pendingPlayback = start
        else start()

        return () => {
          cancelled = true
          clearTimeout(timer)
          if (this.#pendingPlayback === start) this.#pendingPlayback = null
        }
      },
    })
    this.#controller.setInterval(this.#interval)

    return () => {
      this.#controller?.dispose()
      this.#controller = null
      this.#unsubscribe?.()
      this.#unsubscribe = null
      this.#cancelAnimation()
      this.#view = { ...this.#view, simulation: this.engine.snapshot(), presentation: null }
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.#reducedMotion = reduced
    if (reduced) this.settle()
  }

  setSpeed(interval: number): void {
    this.#interval = interval
    this.#controller?.setInterval(interval)
  }

  configure(configuration: SimulationConfiguration): void {
    this.perform(() => {
      this.#controller?.pause()
      this.settle()
      this.engine.configure(configuration)
      this.#controller?.setInterval(this.#interval)
    })
  }

  reset(): void {
    this.perform(() => {
      this.#controller?.pause()
      this.settle()
      this.engine.reset()
      this.#controller?.setInterval(this.#interval)
    })
  }

  next(): void {
    if (this.#view.presentation || this.engine.snapshot().status === 'running') return

    this.perform(() => {
      const capabilities = this.engine.getCapabilities()
      if (capabilities.canNextHistory) this.engine.nextHistory()
      else if (capabilities.canExecuteNext) this.engine.next()
    })
  }

  access(reference: PageReference): void {
    if (this.#view.presentation || !this.engine.getCapabilities().canAcceptManual) return

    this.perform(() => {
      this.engine.access(reference)
    })
  }

  togglePlayback(): void {
    this.perform(() => {
      if (this.engine.getCapabilities().canPause) this.#controller?.pause()
      else if (!this.#view.presentation && this.engine.getCapabilities().canRun)
        this.#controller?.start()
    })
  }

  inspect(position: number): void {
    this.perform(() => {
      this.#controller?.pause()
      this.settle()
      this.engine.goToStep(position)
    })
  }

  settle(): void {
    this.#cancelAnimation()
    this.#view = { ...this.#view, presentation: null }
    this.#emit()
    const pending = this.#pendingPlayback
    this.#pendingPlayback = null
    pending?.()
  }

  perform(action: () => void): void {
    try {
      action()
    } catch (error) {
      this.#view = {
        ...this.#view,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to complete this operation. Reset the simulator to continue.',
      }
      this.#emit()
    }
  }

  #advanceAnimation(): void {
    const generation = this.#generation
    this.#timer = setTimeout(
      () => {
        if (generation !== this.#generation) return
        const presentation = this.#view.presentation
        if (!presentation) return

        if (presentation.eventIndex >= presentation.step.result.events.length) {
          this.settle()
        } else {
          this.#view = {
            ...this.#view,
            presentation: { ...presentation, eventIndex: presentation.eventIndex + 1 },
          }
          this.#emit()
          this.#advanceAnimation()
        }
      },
      this.#view.presentation &&
        this.#view.presentation.eventIndex >= this.#view.presentation.step.result.events.length
        ? 300
        : this.#interval,
    )
  }

  #cancelAnimation(): void {
    this.#generation += 1
    clearTimeout(this.#timer)
  }

  #emit(): void {
    this.#listeners.forEach((listener) => listener())
  }
}
