import { useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import type { SimulatorSession } from '../animation/SimulatorSession'
import type { SimulationSnapshot } from '../core/engine/SimulationState'
import { parseReferenceString } from '../core/engine/ReferenceStringParser'

export function SimulatorControls({
  session,
  simulation,
  busy,
}: {
  session: SimulatorSession
  simulation: SimulationSnapshot
  busy: boolean
}) {
  const [page, setPage] = useState('')
  const [operation, setOperation] = useState<'read' | 'write'>('read')
  const [error, setError] = useState('')
  const [speed, setSpeed] = useState('500')
  const capabilities = simulation.capabilities
  const running = capabilities.canPause

  function access() {
    if (simulation.liveStepNumber >= 200) return

    const parsed = parseReferenceString(page)
    if (!parsed.ok || parsed.references.length !== 1 || !/^\d+$/.test(page.trim())) {
      setError(
        'Enter one non-negative safe integer page identifier. Choose read or write separately.',
      )

      return
    }

    setError('')
    session.access({ pageId: parsed.references[0].pageId, operation })
  }

  return (
    <section className="mm-controls" aria-label="Execution controls">
      <div className="mm-toolbar">
        {simulation.mode === 'sequence' && (
          <button
            type="button"
            className="button button-primary"
            disabled={!running && (!capabilities.canRun || busy)}
            onClick={() => session.togglePlayback()}
          >
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {running ? 'Pause' : capabilities.canResume ? 'Resume' : 'Run'}
          </button>
        )}
        <button
          type="button"
          className="button"
          disabled={!capabilities.canPrevious || busy}
          onClick={() => session.inspect(simulation.historyPosition - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          Previous Step
        </button>
        {(simulation.mode === 'sequence' || capabilities.isReviewingHistory) && (
          <button
            type="button"
            className="button"
            disabled={
              busy || running || !(capabilities.canExecuteNext || capabilities.canNextHistory)
            }
            onClick={() => session.next()}
          >
            <ChevronRight aria-hidden="true" />
            {capabilities.canNextHistory ? 'Next Recorded Step' : 'Next Step'}
          </button>
        )}
        <button
          type="button"
          className="button"
          disabled={!capabilities.canReset}
          onClick={() => session.reset()}
        >
          <RotateCcw aria-hidden="true" />
          Reset
        </button>
        <div className="mm-speed">
          <label htmlFor="playback-speed">Playback speed</label>
          <select
            id="playback-speed"
            value={speed}
            onChange={(event) => {
              setSpeed(event.target.value)
              session.setSpeed(Number(event.target.value))
            }}
          >
            <option value="1000">Slow · 1 s / event</option>
            <option value="500">Normal · 0.5 s / event</option>
            <option value="150">Fast · 0.15 s / event</option>
          </select>
        </div>
      </div>
      {simulation.mode === 'manual' && (
        <form
          className="mm-manual"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            access()
          }}
        >
          <label>
            Page identifier
            <input
              inputMode="numeric"
              value={page}
              onChange={(event) => setPage(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby="manual-error"
            />
          </label>
          <div>
            <label htmlFor="manual-operation">Operation</label>
            <select
              id="manual-operation"
              value={operation}
              onChange={(event) => setOperation(event.target.value === 'write' ? 'write' : 'read')}
            >
              <option value="read">Read</option>
              <option value="write">Write</option>
            </select>
          </div>
          <button
            className="button button-primary"
            disabled={busy || !capabilities.canAcceptManual || simulation.liveStepNumber >= 200}
          >
            Access Page
          </button>
          <p id="manual-error" role={error ? 'alert' : undefined} className="mm-error mm-wide">
            {error}
          </p>
          {simulation.liveStepNumber >= 200 && (
            <p>Manual session limit reached. Reset to begin another session.</p>
          )}
        </form>
      )}
      <p className="mm-hint">
        {busy
          ? 'Presenting this reference’s events. Pause stops new references and lets this transition finish.'
          : capabilities.isReviewingHistory
            ? 'Inspecting recorded history. Return to Latest to continue execution.'
            : capabilities.hasCompleted
              ? 'Sequence complete. Inspect the recorded steps or reset to run again.'
              : 'Next Step executes one reference. Run presents each internal event in order.'}
      </p>
    </section>
  )
}
