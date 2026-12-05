import { useState } from 'react'
import { Settings2 } from 'lucide-react'
import { algorithmRegistry } from '../core/algorithms/algorithmRegistry'
import { parseReferenceString } from '../core/engine/ReferenceStringParser'
import type { SimulationConfiguration, SimulationSnapshot } from '../core/engine/SimulationState'
import type { AlgorithmId } from '../core/models/PolicySnapshot'
import type { SimulatorSession } from '../animation/SimulatorSession'
import { DEFAULT_REFERENCE } from '../hooks/useMemorySimulator'
import { algorithmNotes } from '../utils/presentation'

export function AlgorithmSelector({
  selected,
  onSelect,
}: {
  selected: AlgorithmId
  onSelect: (id: AlgorithmId) => void
}) {
  const algorithm = algorithmRegistry.find((entry) => entry.id === selected)

  return (
    <section className="panel mm-overview" aria-labelledby="algorithm-title">
      <h2 id="algorithm-title">Algorithm Overview</h2>
      <div className="mm-algorithms" role="group" aria-label="Page replacement algorithm">
        {algorithmRegistry.map((entry) => (
          <button
            type="button"
            key={entry.id}
            aria-pressed={entry.id === selected}
            onClick={() => onSelect(entry.id)}
          >
            {entry.id === 'optimal' ? 'Optimal' : entry.shortName}
          </button>
        ))}
      </div>
      <div className="mm-overview-description">
        <strong>{algorithm?.displayName}</strong>
        <span className="badge">{algorithm?.structure} linked list</span>
        <p>{algorithmNotes[selected].strategy}</p>
      </div>
    </section>
  )
}

export function SimulatorConfiguration({
  simulation,
  session,
}: {
  simulation: SimulationSnapshot
  session: SimulatorSession
}) {
  const configuration = simulation.configuration
  const [reference, setReference] = useState(
    configuration?.mode === 'sequence'
      ? configuration.references
          .map((item) => `${item.operation === 'write' ? 'W' : ''}${item.pageId}`)
          .join(', ')
      : DEFAULT_REFERENCE,
  )
  const [capacity, setCapacity] = useState(String(configuration?.capacity ?? 3))
  const [mode, setMode] = useState(configuration?.mode ?? 'sequence')
  const [interval, setInterval] = useState(
    String(configuration?.algorithm === 'nru' ? (configuration.options?.resetInterval ?? 4) : 4),
  )
  const [error, setError] = useState<{ field: string; message: string } | null>(null)
  const algorithm = configuration?.algorithm ?? 'fifo'

  function apply() {
    const frames = Number(capacity)
    if (!Number.isInteger(frames) || frames < 1 || frames > 8) {
      setError({ field: 'capacity', message: 'Choose between 1 and 8 physical frames.' })

      return
    }

    const resetInterval = Number(interval)
    if (algorithm === 'nru' && (!Number.isSafeInteger(resetInterval) || resetInterval <= 0)) {
      setError({ field: 'interval', message: 'Reset interval must be a positive safe integer.' })

      return
    }

    const parsed = parseReferenceString(reference)
    if (mode === 'sequence' && !parsed.ok) {
      setError({
        field: 'reference',
        message: parsed.issues
          .map(
            (issue) =>
              `${issue.message} at character ${issue.position + 1}${issue.token ? ` (“${issue.token}”)` : ''}.`,
          )
          .join(' '),
      })

      return
    }

    if (mode === 'sequence' && parsed.ok && parsed.references.length > 200) {
      setError({
        field: 'reference',
        message: 'Use up to 200 references per sequence in this educational UI.',
      })

      return
    }

    const policy =
      algorithm === 'nru'
        ? { algorithm, capacity: frames, options: { resetInterval } }
        : { algorithm, capacity: frames }
    let next: SimulationConfiguration
    if (mode === 'manual' && policy.algorithm !== 'optimal') {
      next = { ...policy, algorithm: policy.algorithm, mode: 'manual' }
    } else {
      next = { ...policy, mode: 'sequence', references: parsed.ok ? parsed.references : [] }
    }

    setError(null)
    session.configure(next)
  }

  return (
    <section className="panel" aria-labelledby="configuration-title">
      <div className="section-heading">
        <Settings2 aria-hidden="true" />
        <h2 id="configuration-title">Simulator Configuration</h2>
      </div>
      <form
        className="mm-configuration"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          apply()
        }}
      >
        <label>
          Memory frames
          <input
            type="number"
            min="1"
            max="8"
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
            aria-invalid={error?.field === 'capacity'}
            aria-describedby="configuration-error configuration-hint"
          />
        </label>
        <div>
          <label htmlFor="input-mode">Input mode</label>
          <select
            id="input-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value === 'manual' ? 'manual' : 'sequence')}
          >
            <option value="sequence">Reference sequence</option>
            <option value="manual" disabled={simulation.capabilities.requiresSequence}>
              Manual references
            </option>
          </select>
        </div>
        {algorithm === 'nru' && (
          <label>
            Reference-bit reset interval
            <input
              type="number"
              min="1"
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
              aria-invalid={error?.field === 'interval'}
              aria-describedby="configuration-error nru-hint"
            />
          </label>
        )}
        {mode === 'sequence' && (
          <div className="mm-reference-input">
            <label htmlFor="reference-string">Reference string</label>
            <textarea
              id="reference-string"
              rows={2}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              aria-invalid={error?.field === 'reference'}
              aria-describedby="reference-hint configuration-error"
            />
            <span id="reference-hint" className="mm-hint">
              Separate with commas or spaces: 7, R0, W1. Bare identifiers mean read.
            </span>
          </div>
        )}
        <div className="mm-apply">
          <button className="button button-primary" type="submit">
            Apply &amp; reset
          </button>
        </div>
        <p id="configuration-hint" className="mm-hint mm-wide">
          Draft changes take effect when applied. UI limits: 1–8 frames, 200 sequence references,
          200 manual accesses per session.
        </p>
        {simulation.capabilities.requiresSequence && (
          <p className="mm-hint mm-wide">
            Optimal requires a predefined sequence to inspect future references; manual mode is
            unavailable.
          </p>
        )}
        {algorithm === 'nru' && (
          <p id="nru-hint" className="mm-hint mm-wide">
            Periodically clears reference bits (R). Modified bits (M) remain unchanged. Default:
            every 4 accesses.
          </p>
        )}
        <p id="configuration-error" className="mm-error mm-wide" role={error ? 'alert' : undefined}>
          {error?.message}
        </p>
      </form>
    </section>
  )
}
