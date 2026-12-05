import { useRef, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { PageHeader } from '../../components/common/PageHeader'
import { useMemorySimulator } from '../../features/memory-management/hooks/useMemorySimulator'
import {
  AlgorithmSelector,
  SimulatorConfiguration,
} from '../../features/memory-management/components/Configuration'
import { SimulatorControls } from '../../features/memory-management/components/Controls'
import {
  LinkedListVisualizer,
  PhysicalMemory,
} from '../../features/memory-management/components/Visualizations'
import {
  CurrentOperation,
  ExecutionLog,
  ReferenceSequence,
  SimulationStatistics,
} from '../../features/memory-management/components/SessionResults'
import type { AlgorithmId } from '../../features/memory-management/core/models/PolicySnapshot'
import {
  AlgorithmInsights,
  ResourcesReferences,
  StudyNotes,
} from '../../features/memory-management/components/Education'
import type { PracticalExample } from '../../features/memory-management/education/types'
import './memory-management.css'

export function MemoryManagementPage() {
  const { session, simulation, presentation, error, history, reducedMotion } = useMemorySimulator()
  const configurationArea = useRef<HTMLDivElement>(null)
  const [loadedExample, setLoadedExample] = useState<{ sessionId: number; title: string } | null>(
    null,
  )
  const algorithm = simulation.configuration?.algorithm ?? 'fifo'
  const policy =
    presentation && presentation.eventIndex < presentation.step.result.events.length
      ? presentation.step.before
      : simulation.policy

  function loadExample(example: PracticalExample) {
    session.configure(example.configuration)
    const view = session.getSnapshot()
    if (view.error) return

    setLoadedExample({ sessionId: view.simulation.sessionId, title: example.title })
    configurationArea.current?.focus({ preventScroll: true })
    configurationArea.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  function selectAlgorithm(next: AlgorithmId) {
    if (next === algorithm || !simulation.configuration) return
    const configuration = simulation.configuration
    const base =
      next === 'nru'
        ? { algorithm: next, capacity: configuration.capacity, options: { resetInterval: 4 } }
        : { algorithm: next, capacity: configuration.capacity }

    if (configuration.mode === 'manual' && base.algorithm !== 'optimal') {
      session.configure({ ...base, algorithm: base.algorithm, mode: 'manual' })
    } else {
      session.configure({
        ...base,
        mode: 'sequence',
        references: configuration.mode === 'sequence' ? configuration.references : [],
      })
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <PageHeader
        title="Memory Management Simulator"
        description="Explore page replacement algorithms and visualize how physical memory changes with every page reference."
      />
      <div className="mm-workspace">
        <AlgorithmSelector selected={algorithm} onSelect={selectAlgorithm} />
        <StudyNotes algorithm={algorithm} />
        <div
          ref={configurationArea}
          className="mm-configuration-area"
          tabIndex={-1}
          role="group"
          aria-label="Simulator configuration area"
        >
          <p role="status" className="mm-example-notice">
            {loadedExample?.sessionId === simulation.sessionId &&
              `Loaded: ${loadedExample.title}. Use Next Step or Run when ready.`}
          </p>
          <SimulatorConfiguration
            key={`configuration-${simulation.sessionId}`}
            simulation={simulation}
            session={session}
          />
        </div>
        <SimulatorControls simulation={simulation} session={session} busy={presentation !== null} />
        {(error || simulation.status === 'failed') && (
          <p role="alert" className="mm-error">
            {error ??
              'Policy execution failed. Reset or reconfigure to continue; live state was not rolled back.'}
          </p>
        )}
        <ReferenceSequence simulation={simulation} history={history} />
        {policy && (
          <div className="mm-visualizations" key={`visualizations-${simulation.sessionId}`}>
            <PhysicalMemory
              policy={policy}
              presentation={presentation}
              step={simulation.inspectedStep}
              reducedMotion={reducedMotion}
            />
            <LinkedListVisualizer
              policy={policy}
              presentation={presentation}
              step={simulation.inspectedStep}
              reducedMotion={reducedMotion}
            />
          </div>
        )}
        <CurrentOperation simulation={simulation} presentation={presentation} />
        <SimulationStatistics simulation={simulation} />
        <ExecutionLog simulation={simulation} history={history} session={session} />
        <AlgorithmInsights algorithm={algorithm} onLoadExample={loadExample} />
        <ResourcesReferences algorithm={algorithm} />
      </div>
    </MotionConfig>
  )
}
