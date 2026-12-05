import { useEffect, useRef } from 'react'
import { BookOpen, ChartNoAxesColumnIncreasing, ListOrdered } from 'lucide-react'
import type { SimulationSnapshot, SimulationStep } from '../core/engine/SimulationState'
import type { Presentation, SimulatorSession } from '../animation/SimulatorSession'
import { createExecutionLog, formatExecutionLog } from '../core/engine/ExecutionLog'
import { algorithmRegistry } from '../core/algorithms/algorithmRegistry'
import type { AlgorithmId } from '../core/models/PolicySnapshot'
import { algorithmNotes, describeEvent, describeReason } from '../utils/presentation'

export function ReferenceSequence({
  simulation,
  history,
}: {
  simulation: SimulationSnapshot
  history: readonly SimulationStep[]
}) {
  const references =
    simulation.configuration?.mode === 'sequence'
      ? simulation.configuration.references
      : history.map((step) => step.result.reference)
  const current = useRef<HTMLLIElement>(null)

  useEffect(() => {
    // Scroll only the local strip; never move the page away from the controls.
    const item = current.current
    if (item && item.parentElement)
      item.parentElement.scrollLeft = Math.max(
        0,
        item.offsetLeft - item.parentElement.offsetLeft - item.parentElement.clientWidth / 2,
      )
  }, [simulation.historyPosition])

  return (
    <section className="panel" aria-labelledby="sequence-title">
      <div className="mm-section-top">
        <h2 id="sequence-title">
          {simulation.mode === 'manual' ? 'Manual Reference History' : 'Reference Sequence'}
        </h2>
        <span className="badge">
          Step {simulation.historyPosition}
          {simulation.totalReferences !== null && ` of ${simulation.totalReferences}`}
        </span>
      </div>
      {references.length === 0 ? (
        <p className="mm-hint">
          {simulation.mode === 'manual'
            ? 'Access a page to begin. No future references are assumed.'
            : 'This sequence is empty. Apply a reference string to begin.'}
        </p>
      ) : (
        <ol className="mm-sequence" aria-label="Page references">
          {references.map((reference, index) => {
            const inspected = index === simulation.historyPosition - 1
            const outcome =
              index < simulation.historyPosition ? history[index]?.result.kind : undefined

            return (
              <li
                key={index}
                ref={inspected ? current : undefined}
                aria-current={inspected ? 'step' : undefined}
                className={`${outcome ? `mm-${outcome}` : ''} ${inspected ? 'is-current' : ''}`}
              >
                <strong>
                  {reference.operation === 'write' ? 'W' : 'R'}
                  {reference.pageId}
                </strong>
                <small>
                  {outcome === 'hit'
                    ? '✓ Hit'
                    : outcome === 'fault'
                      ? '! Fault'
                      : history[index]
                        ? 'Recorded'
                        : 'Upcoming'}
                </small>
              </li>
            )
          })}
        </ol>
      )}
      <p className="mm-hint">
        R = read · W = write · ✓ hit · ! fault · outlined item = inspected reference
      </p>
    </section>
  )
}

export function CurrentOperation({
  simulation,
  presentation,
}: {
  simulation: SimulationSnapshot
  presentation: Presentation | null
}) {
  const step = simulation.inspectedStep
  const event = presentation?.step.result.events[presentation.eventIndex]
  const result = step?.result
  const summary = step
    ? formatExecutionLog(createExecutionLog(step)[0])
    : 'Memory is empty. Choose Next Step, Run, or enter a manual reference.'

  return (
    <section className="mm-operation" aria-labelledby="operation-title">
      <div className="mm-section-top">
        <h2 id="operation-title">Current Operation</h2>
        <span className="badge">
          {presentation
            ? event
              ? `Event ${presentation.eventIndex + 1} of ${presentation.step.result.events.length}`
              : 'Settling completed state'
            : simulation.capabilities.isReviewingHistory
              ? 'Historical inspection'
              : simulation.status}
        </span>
      </div>
      <p>{event ? describeEvent(event) : summary}</p>
      {!presentation && result?.replacement && (
        <p>
          {describeReason(result.decision.reason)}
          {result.writeBackRequired && ' Dirty page eviction requires a simulated disk write-back.'}
        </p>
      )}
      <p className="mm-sr-only" role="status">
        {!presentation && step
          ? `${result?.kind === 'hit' ? 'Page hit.' : 'Page fault.'} ${summary}`
          : ''}
      </p>
    </section>
  )
}

export function SimulationStatistics({ simulation }: { simulation: SimulationSnapshot }) {
  const statistics = simulation.statistics
  const values = [
    ['Total references', statistics.totalReferences],
    ['Page hits', statistics.pageHits],
    ['Page faults', statistics.pageFaults],
    ['Replacements', statistics.replacements],
    ['Hit ratio', `${(statistics.hitRatio * 100).toFixed(2)}%`],
    ['Fault ratio', `${(statistics.faultRatio * 100).toFixed(2)}%`],
  ]
  const secondary = [
    ['Read accesses', statistics.readAccesses],
    ['Write accesses', statistics.writeAccesses],
    ['Clean evictions', statistics.cleanEvictions],
    ['Dirty evictions', statistics.dirtyEvictions],
    ['Simulated disk reads', statistics.diskReads],
    ['Simulated disk write-backs', statistics.diskWriteBacks],
  ]

  return (
    <section className="panel" aria-labelledby="statistics-title">
      <div className="section-heading">
        <ChartNoAxesColumnIncreasing aria-hidden="true" />
        <h2 id="statistics-title">Statistics</h2>
      </div>
      <dl className="mm-statistics">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd data-stat={label}>{value}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>Access and simulated I/O details</summary>
        <dl className="mm-statistics">
          {secondary.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd data-stat={label}>{value}</dd>
            </div>
          ))}
        </dl>
      </details>
      <p className="mm-hint">
        Completed reference totals at inspected step {simulation.historyPosition}. During event
        presentation, this step is already committed by the engine.
      </p>
    </section>
  )
}

export function ExecutionLog({
  simulation,
  history,
  session,
}: {
  simulation: SimulationSnapshot
  history: readonly SimulationStep[]
  session: SimulatorSession
}) {
  const logRef = useRef<HTMLOListElement>(null)
  const follow = useRef(true)

  useEffect(() => {
    const log = logRef.current
    if (
      log &&
      follow.current &&
      simulation.status === 'running' &&
      !simulation.capabilities.isReviewingHistory
    )
      log.scrollTop = log.scrollHeight
  }, [history, simulation.status, simulation.capabilities.isReviewingHistory])

  return (
    <section className="panel" aria-labelledby="log-title">
      <div className="mm-section-top">
        <div className="section-heading">
          <ListOrdered aria-hidden="true" />
          <h2 id="log-title">Execution Log</h2>
        </div>
        <span className="mm-hint">{history.length} recorded references</span>
      </div>
      <div className="mm-toolbar mm-history-controls">
        <button
          type="button"
          className="button"
          disabled={simulation.historyPosition === 0}
          onClick={() => session.inspect(0)}
        >
          Initial State
        </button>
        <button
          type="button"
          className="button"
          disabled={!simulation.capabilities.isReviewingHistory}
          onClick={() => session.inspect(simulation.liveStepNumber)}
        >
          Return to Latest
        </button>
        <span className="mm-hint">
          {simulation.capabilities.isReviewingHistory
            ? `Inspecting step ${simulation.historyPosition}; live state remains at ${simulation.liveStepNumber}.`
            : 'Select any recorded step to inspect its memory and statistics.'}
        </span>
      </div>
      {history.length === 0 ? (
        <p className="mm-empty">No references processed yet.</p>
      ) : (
        <ol
          className="mm-log"
          ref={logRef}
          onScroll={() => {
            const log = logRef.current
            if (log) follow.current = log.scrollHeight - log.scrollTop - log.clientHeight < 35
          }}
        >
          {history.map((step) => (
            <li
              key={step.stepNumber}
              className={simulation.historyPosition === step.stepNumber ? 'is-selected' : ''}
            >
              <button
                type="button"
                className="mm-log-select"
                aria-label={`Inspect step ${step.stepNumber}: ${step.result.reference.operation} page ${step.result.reference.pageId}, page ${step.result.kind}`}
                aria-current={simulation.historyPosition === step.stepNumber ? 'step' : undefined}
                onClick={() => session.inspect(step.stepNumber)}
              >
                <span className="badge">Step {step.stepNumber}</span>
                <span>
                  <strong>
                    {step.result.reference.operation === 'write' ? 'Write' : 'Read'}{' '}
                    {step.result.reference.pageId}
                  </strong>{' '}
                  · {formatExecutionLog(createExecutionLog(step)[0])}
                </span>
                <span className={`mm-outcome mm-${step.result.kind}`}>
                  {step.result.kind === 'hit' ? '✓ Hit' : '! Fault'}
                </span>
              </button>
              <details>
                <summary>Internal events · {step.result.events.length}</summary>
                <ol className="mm-event-log">
                  {createExecutionLog(step, true).map(
                    (entry) =>
                      entry.level === 'detail' && (
                        <li key={entry.eventIndex}>{describeEvent(entry.event)}</li>
                      ),
                  )}
                </ol>
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function AlgorithmDetails({ algorithm }: { algorithm: AlgorithmId }) {
  const descriptor = algorithmRegistry.find((entry) => entry.id === algorithm)

  return (
    <section className="panel mm-education" aria-labelledby="details-title">
      <div className="section-heading">
        <BookOpen aria-hidden="true" />
        <h2 id="details-title">Understanding {descriptor?.displayName}</h2>
      </div>
      <p>
        This simulator uses a {descriptor?.structure} linked list to track the policy’s resident
        pages. Physical frame indexes stay fixed even when the list order changes.
      </p>
      <h3>Reading the visualization</h3>
      <p>{algorithmNotes[algorithm].metadata}</p>
      <p className="mm-hint">
        Candidate and victim labels show recorded decisions. Event facts describe operations in
        order; the full diagram transitions between verified before/after snapshots. Expanded
        examples, pseudocode, tradeoffs, complexity and academic references are planned for Phase 7.
      </p>
    </section>
  )
}
