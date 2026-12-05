import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'motion/react'
import { SimulatorSession } from '../animation/SimulatorSession'
import { parseReferenceString } from '../core/engine/ReferenceStringParser'
import type { SimulationConfiguration } from '../core/engine/SimulationState'

export const DEFAULT_REFERENCE = '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2'

function initialConfiguration(): SimulationConfiguration {
  const parsed = parseReferenceString(DEFAULT_REFERENCE)

  return {
    algorithm: 'fifo',
    capacity: 3,
    mode: 'sequence',
    references: parsed.ok ? parsed.references : [],
  }
}

export function useMemorySimulator() {
  const [session] = useState(() => new SimulatorSession(initialConfiguration()))
  const view = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot)
  const reducedMotion = useReducedMotion() ?? false

  useEffect(() => session.connect(), [session])
  useEffect(() => session.setReducedMotion(reducedMotion), [session, reducedMotion])

  const simulation = view.simulation
  const history = useMemo(
    () => (simulation.liveStepNumber === 0 ? [] : session.engine.getHistory()),
    [session, simulation],
  )

  return { session, ...view, history, reducedMotion }
}
