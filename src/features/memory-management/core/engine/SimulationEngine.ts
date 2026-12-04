import type { PageReplacementPolicy } from '../algorithms/PageReplacementPolicy'
import { resolveReference } from '../models/Page'
import type { PageReference, ResolvedPageReference } from '../models/Page'
import type { PolicySnapshot } from '../models/PolicySnapshot'
import { prepareConfiguration } from './SimulationConfiguration'
import { SimulationError } from './SimulationError'
import { accumulateStatistics, initialStatistics } from './SimulationStatistics'
import type { SimulationStatistics } from './SimulationStatistics'
import { freezeData } from './SimulationState'
import type { SimulationCapabilities, SimulationConfiguration, SimulationSnapshot, SimulationStatus, SimulationStep } from './SimulationState'

export type SimulationListener = (snapshot: SimulationSnapshot) => void

export class SimulationEngine {
  #configuration: SimulationConfiguration | null = null
  #policy: PageReplacementPolicy | null = null
  #initial: PolicySnapshot | null = null
  #history: SimulationStep[] = []
  #position = 0
  #sessionId = 0
  #status: SimulationStatus = 'idle'
  #disposed = false
  #notifying = false
  #playbackOwner = false
  #listeners = new Map<SimulationListener, (error: unknown) => void>()
  #snapshot: SimulationSnapshot | undefined

  constructor(configuration?: SimulationConfiguration) {
    if (configuration !== undefined) {
      this.configure(configuration)
    }
  }

  configure(configuration: SimulationConfiguration): void {
    this.#assertMutable()
    const prepared = prepareConfiguration(configuration)
    this.#configuration = prepared.configuration
    this.#policy = prepared.policy
    this.#initial = prepared.initial
    this.#history = []
    this.#position = 0
    this.#sessionId += 1
    this.#status = configuration.mode === 'sequence' && configuration.references.length === 0 ? 'completed' : 'ready'
    this.#publish()
  }

  loadReferences(references: readonly PageReference[]): void {
    const configuration = this.#requireConfiguration()

    if (configuration.mode !== 'sequence') {
      throw new SimulationError('invalid-state', 'Loading references requires sequence mode')
    }

    this.configure({ ...configuration, references })
  }

  /** Reset and restart are intentionally aliases: retain configuration and return to step 0. */
  reset(): void {
    this.configure(this.#requireConfiguration())
  }

  restart(): void {
    this.reset()
  }

  next(): SimulationStep {
    this.#assertMutable()

    if (!this.getCapabilities().canExecuteNext) {
      throw new SimulationError('invalid-state', 'Next requires remaining sequence references at the latest history position')
    }

    const configuration = this.#requireConfiguration()

    if (configuration.mode !== 'sequence') {
      throw new SimulationError('invalid-state', 'Next requires sequence mode')
    }

    const index = this.#history.length

    return this.#execute(resolveReference(configuration.references[index]), index)
  }

  access(reference: PageReference): SimulationStep {
    this.#assertMutable()

    if (!this.getCapabilities().canAcceptManual) {
      throw new SimulationError('invalid-state', 'Manual access requires manual mode at the latest history position')
    }

    let resolved: ResolvedPageReference

    try {
      resolved = resolveReference(reference)
    } catch (cause) {
      throw new SimulationError('invalid-reference', 'Invalid manual reference', cause)
    }

    return this.#execute(resolved, null)
  }

  runAll(): readonly SimulationStep[] {
    this.#assertMutable()
    const configuration = this.#requireConfiguration()

    if (configuration.mode !== 'sequence' || this.#position !== this.#history.length || this.#status === 'failed') {
      throw new SimulationError('invalid-state', 'Run all requires sequence mode at the latest history position')
    }

    const steps: SimulationStep[] = []

    while (this.hasMoreReferences()) {
      steps.push(this.next())
    }

    return Object.freeze(steps)
  }

  #execute(reference: ResolvedPageReference, referenceIndex: number | null): SimulationStep {
    const policy = this.#policy
    const before = this.getLatestStep()?.after ?? this.#initial
    const configuration = this.#requireConfiguration()

    if (policy === null || before === null) {
      throw new SimulationError('invalid-state', 'Simulation is not configured')
    }

    let step: SimulationStep

    try {
      const context = configuration.algorithm === 'optimal' && configuration.mode === 'sequence'
        ? { futureReferences: configuration.references.slice(this.#history.length + 1) }
        : undefined
      const result = policy.access(reference, context)
      step = freezeData({
        stepNumber: this.#history.length + 1,
        referenceIndex,
        result,
        before,
        after: policy.snapshot(),
        statistics: accumulateStatistics(this.getStatistics(), result),
      })
    } catch (cause) {
      // A policy may already have mutated. Keep the last committed view, disable execution.
      this.#status = 'failed'
      this.#publish()
      throw new SimulationError('policy-failure', 'Policy execution failed; reset or reconfigure before continuing. State was not rolled back.', cause)
    }

    this.#history.push(step)
    this.#position = this.#history.length
    this.#status = configuration.mode === 'sequence' && !this.hasMoreReferences()
      ? 'completed'
      : this.#status === 'running' ? 'running' : 'paused'
    this.#publish()

    return step
  }

  hasMoreReferences(): boolean {

    return this.#configuration?.mode === 'sequence' && this.#history.length < this.#configuration.references.length
  }

  getStatistics(): SimulationStatistics {

    return this.getLatestStep()?.statistics ?? freezeData(initialStatistics())
  }

  getHistory(): readonly SimulationStep[] {

    return Object.freeze([...this.#history])
  }

  getStep(stepNumber: number): SimulationStep {
    if (!Number.isSafeInteger(stepNumber) || stepNumber < 1 || stepNumber > this.#history.length) {
      throw new SimulationError('invalid-history', 'Step number must identify a completed step (1..N)')
    }

    return this.#history[stepNumber - 1]
  }

  getLatestStep(): SimulationStep | null {

    return this.#history.at(-1) ?? null
  }

  getInitialState(): PolicySnapshot | null {

    return this.#initial
  }

  goToStep(position: number): void {
    this.#assertMutable()

    if (!Number.isSafeInteger(position) || position < 0 || position > this.#history.length) {
      throw new SimulationError('invalid-history', 'History position must be 0..N; 0 is the initial state')
    }

    if (this.#status === 'running') {
      throw new SimulationError('invalid-state', 'Pause playback before inspecting history')
    }

    if (position !== this.#position) {
      this.#position = position
      this.#publish()
    }
  }

  previousHistory(): void {
    this.goToStep(this.#position - 1)
  }

  nextHistory(): void {
    this.goToStep(this.#position + 1)
  }

  returnToInitial(): void {
    this.goToStep(0)
  }

  returnToLatest(): void {
    this.goToStep(this.#history.length)
  }

  getCapabilities(): SimulationCapabilities {
    const active = !this.#disposed && this.#configuration !== null && this.#status !== 'failed'
    const reviewing = this.#position !== this.#history.length
    const sequence = active && !reviewing && this.hasMoreReferences()

    return freezeData({
      canExecuteNext: sequence,
      canRun: sequence && this.#status !== 'running',
      canPause: active && this.#status === 'running',
      canResume: sequence && this.#status === 'paused',
      canReset: !this.#disposed && this.#configuration !== null,
      canPrevious: !this.#disposed && this.#status !== 'running' && this.#position > 0,
      canNextHistory: !this.#disposed && this.#status !== 'running' && reviewing,
      canAcceptManual: active && !reviewing && this.#configuration?.mode === 'manual',
      requiresSequence: this.#configuration?.algorithm === 'optimal',
      isReviewingHistory: reviewing,
      hasCompleted: this.#status === 'completed',
    })
  }

  snapshot(): SimulationSnapshot {
    if (this.#snapshot !== undefined) {
      return this.#snapshot
    }

    const inspectedStep = this.#position === 0 ? null : this.getStep(this.#position)
    this.#snapshot = freezeData({
      sessionId: this.#sessionId,
      configuration: this.#configuration,
      status: this.#status,
      mode: this.#configuration?.mode ?? null,
      disposed: this.#disposed,
      referencePosition: this.#configuration?.mode === 'sequence' ? this.#history.length : null,
      totalReferences: this.#configuration?.mode === 'sequence' ? this.#configuration.references.length : null,
      liveStepNumber: this.#history.length,
      historyPosition: this.#position,
      latestStep: this.getLatestStep(),
      inspectedStep,
      policy: inspectedStep?.after ?? this.#initial,
      statistics: inspectedStep?.statistics ?? initialStatistics(),
      hasMoreReferences: this.hasMoreReferences(),
      capabilities: this.getCapabilities(),
    })

    return this.#snapshot
  }

  /** Controller integration: one scheduler owner per engine. */
  attachPlayback(): () => void {
    this.#assertMutable()

    if (this.#playbackOwner) {
      throw new SimulationError('invalid-state', 'A playback controller is already attached')
    }

    this.#playbackOwner = true
    let released = false

    return () => {
      if (!released) {
        released = true
        this.#playbackOwner = false
      }
    }
  }

  startPlayback(): void {
    this.#assertMutable()

    if (!this.#playbackOwner || !this.getCapabilities().canRun) {
      throw new SimulationError('invalid-state', 'Playback requires a controller and remaining references at the latest state')
    }

    this.#status = 'running'
    this.#publish()
  }

  pausePlayback(): void {
    this.#assertMutable()

    if (this.#status === 'running') {
      this.#status = 'paused'
      this.#publish()
    }
  }

  subscribe(listener: SimulationListener, onError: (error: unknown) => void = () => {}): () => void {
    this.#assertMutable()
    this.#listeners.set(listener, onError)

    return () => { this.#listeners.delete(listener) }
  }

  dispose(): void {
    if (this.#disposed) {
      return
    }

    this.#assertMutable()
    this.#disposed = true

    if (this.#status === 'running') {
      this.#status = 'paused'
    }

    this.#publish()
    this.#listeners.clear()
  }

  #publish(): void {
    this.#snapshot = undefined
    const snapshot = this.snapshot()
    this.#notifying = true

    try {
      for (const [listener, onError] of [...this.#listeners]) {
        try {
          listener(snapshot)
        } catch (error) {
          try {
            onError(error)
          } catch {
            // Observers cannot invalidate committed simulation state or starve other observers.
          }
        }
      }
    } finally {
      this.#notifying = false
    }
  }

  #assertMutable(): void {
    if (this.#disposed) {
      throw new SimulationError('disposed', 'Simulation engine has been disposed')
    }

    if (this.#notifying) {
      throw new SimulationError('reentrant-update', 'Listeners may read state but must defer mutations until notification completes')
    }
  }

  #requireConfiguration(): SimulationConfiguration {
    if (this.#configuration === null) {
      throw new SimulationError('invalid-state', 'Configure the simulation first')
    }

    return this.#configuration
  }
}
