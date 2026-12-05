import { Fragment, useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Cpu, GitBranch } from 'lucide-react'
import type { Presentation } from '../animation/SimulatorSession'
import type { PolicySnapshot } from '../core/models/PolicySnapshot'
import type { SimulationStep } from '../core/engine/SimulationState'
import type { PolicyEvent } from '../core/models/PageAccessResult'
import { describeEvent, eventPage } from '../utils/presentation'

interface VisualizationProps {
  policy: PolicySnapshot
  presentation: Presentation | null
  step: SimulationStep | null
  reducedMotion: boolean
}

function eventState(event: PolicyEvent | undefined): string {
  if (!event) return ''
  if (event.type === 'victim-selected' || event.type === 'evicted' || event.type === 'node-removed')
    return 'victim'
  if (event.type === 'write-back-required') return 'writeback'
  if (event.type === 'hit' || event.type === 'loaded' || event.type === 'node-inserted')
    return 'arrival'

  return 'candidate'
}

export function PhysicalMemory({ policy, presentation, step, reducedMotion }: VisualizationProps) {
  const event = presentation?.step.result.events[presentation.eventIndex]
  const selected = eventPage(event)
  const result = step?.result
  const eventFrame =
    event && 'frameIndex' in event
      ? event.frameIndex
      : event && 'page' in event
        ? event.page.frameIndex
        : event && 'node' in event
          ? event.node.frameIndex
          : null

  return (
    <section className="panel mm-memory" aria-labelledby="memory-title">
      <div className="section-heading">
        <Cpu aria-hidden="true" />
        <h2 id="memory-title">Physical Memory</h2>
      </div>
      <p className="mm-hint">
        Stable frame positions · simplified educational memory, not real system memory.
      </p>
      <div className="mm-frames">
        {policy.frames.map((frame) => {
          const active = presentation
            ? (selected !== null && frame.page?.pageId === selected) || eventFrame === frame.index
            : result?.frameIndex === frame.index

          return (
            <div
              key={frame.index}
              className={`mm-frame ${active ? `is-${presentation ? eventState(event) : result?.kind === 'hit' ? 'arrival' : 'candidate'}` : ''}`}
              data-frame={frame.index}
            >
              <span>Frame {frame.index}</span>
              {reducedMotion ? (
                <strong>{frame.page ? frame.page.pageId : 'Empty'}</strong>
              ) : (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.strong
                    key={frame.page?.pageId ?? 'empty'}
                    initial={{ opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : -10 }}
                    transition={{ duration: reducedMotion ? 0 : 0.12 }}
                  >
                    {frame.page ? frame.page.pageId : 'Empty'}
                  </motion.strong>
                </AnimatePresence>
              )}
              <small>
                {frame.page
                  ? frame.page.modified
                    ? 'Dirty · M = 1'
                    : 'Clean · M = 0'
                  : 'Available'}
              </small>
              {active && (
                <small className="mm-frame-status">
                  {presentation
                    ? event?.type.replaceAll('-', ' ')
                    : result?.kind === 'hit'
                      ? 'Page hit'
                      : 'Page loaded'}
                </small>
              )}
            </div>
          )
        })}
      </div>
      {result?.replacement && (
        <p className="mm-replacement">
          Frame {result.frameIndex}: outgoing page <strong>{result.evicted.pageId}</strong> →
          incoming page <strong>{result.loaded.pageId}</strong>
          {result.writeBackRequired && ' · Dirty eviction: simulated disk write-back required.'}
        </p>
      )}
      {presentation && event && (
        <p className="mm-hint">
          Memory and links show the verified state before this reference while its event trace is
          presented; they settle to the completed state together.
        </p>
      )}
    </section>
  )
}

interface Point {
  x: number
  y: number
}

const NODE_WIDTH = 158
const NODE_HEIGHT = 164

function connectorPath(from: Point, to: Point, offset: number): string {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) {
    return `M ${from.x + NODE_WIDTH / 2} ${from.y - 22} C ${from.x + 140} ${from.y - 130}, ${from.x - 140} ${from.y - 130}, ${from.x - NODE_WIDTH / 2} ${from.y - 22}`
  }

  const scale = Math.min(
    (NODE_WIDTH / 2 + 7) / (Math.abs(dx) || Infinity),
    (NODE_HEIGHT / 2 + 7) / (Math.abs(dy) || Infinity),
  )
  // Axis-aligned edges need the finite axis, rather than a zero ratio on the other.
  const edge =
    dx === 0
      ? (NODE_HEIGHT / 2 + 7) / Math.abs(dy)
      : dy === 0
        ? (NODE_WIDTH / 2 + 7) / Math.abs(dx)
        : scale
  const perpendicularX = (-dy / Math.hypot(dx, dy)) * offset
  const perpendicularY = (dx / Math.hypot(dx, dy)) * offset

  return `M ${from.x + dx * edge + perpendicularX} ${from.y + dy * edge + perpendicularY} L ${to.x - dx * edge + perpendicularX} ${to.y - dy * edge + perpendicularY}`
}

export function LinkedListVisualizer({ policy, presentation, reducedMotion }: VisualizationProps) {
  const markerId = useId().replaceAll(':', '')
  const Presence = reducedMotion ? Fragment : AnimatePresence
  const circular = policy.algorithm === 'clock'
  const doubly = policy.algorithm === 'lru'
  const radius = Math.max(190, policy.nodes.length * 39)
  const width = circular ? radius * 2 + 220 : Math.max(360, policy.nodes.length * 212 + 68)
  const height = circular ? radius * 2 + 220 : 254
  const positions = new Map(
    policy.nodes.map((node, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / policy.nodes.length
      const point = circular
        ? { x: width / 2 + radius * Math.cos(angle), y: height / 2 + radius * Math.sin(angle) }
        : { x: 114 + index * 212, y: 130 }

      return [node.nodeId, point]
    }),
  )
  const events = presentation?.step.result.events.slice(0, presentation.eventIndex + 1) ?? []
  const event = presentation?.step.result.events[presentation.eventIndex]
  const activePage = eventPage(event)
  let hand = policy.metadata.kind === 'clock' ? policy.metadata.handNodeId : null
  for (const fact of events) {
    if (fact.type === 'hand-advanced') hand = fact.after
  }

  return (
    <section className="panel mm-list" aria-labelledby="list-title">
      <div className="section-heading">
        <GitBranch aria-hidden="true" />
        <h2 id="list-title">Linked List Visualization</h2>
      </div>
      <p className="mm-hint">
        {circular
          ? 'Circular list · next pointers close the ring'
          : doubly
            ? 'Doubly linked · head = least recent, tail = most recent'
            : 'Singly linked · follow next pointers from head to tail'}
      </p>
      {policy.metadata.kind === 'nru' && (
        <p className="mm-hint">
          Next periodic reset before access {policy.metadata.nextResetBefore}.
        </p>
      )}
      {policy.nodes.length === 0 ? (
        <div className="mm-empty">No resident nodes yet. Access a page to build the list.</div>
      ) : (
        <div
          className="mm-list-scroll"
          tabIndex={0}
          role="region"
          aria-label="Linked list diagram; scroll to inspect all nodes"
        >
          <div className="mm-list-canvas" style={{ width, height }}>
            <svg width={width} height={height} className="mm-connectors" aria-hidden="true">
              <defs>
                <marker
                  id={markerId}
                  markerWidth="7"
                  markerHeight="7"
                  refX="6"
                  refY="3.5"
                  orient="auto"
                >
                  <path d="M 0 0 L 7 3.5 L 0 7" fill="currentColor" />
                </marker>
              </defs>
              {policy.nodes.flatMap((node) => {
                const from = positions.get(node.nodeId)
                if (!from) return []

                return [node.nextNodeId, ...(doubly ? [node.previousNodeId] : [])].map(
                  (targetId, index) => {
                    const to = targetId == null ? undefined : positions.get(targetId)
                    if (!to) return null

                    return (
                      <motion.path
                        key={`${node.nodeId}-${index}`}
                        data-source={node.nodeId}
                        data-target={targetId}
                        data-direction={index === 0 ? 'next' : 'previous'}
                        initial={false}
                        animate={{ d: connectorPath(from, to, doubly ? 8 : 0) }}
                        transition={{ duration: reducedMotion ? 0 : 0.25 }}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        markerEnd={`url(#${markerId})`}
                      />
                    )
                  },
                )
              })}
            </svg>
            {circular && (
              <div className="mm-ring-label" style={{ left: width / 2, top: height / 2 }}>
                <strong>Clock hand</strong>
                <span>{hand === null ? 'Unset' : `Node #${hand}`}</span>
                <small>Follow next →</small>
              </div>
            )}
            <Presence>
              {policy.nodes.map((node) => {
                const point = positions.get(node.nodeId)
                const resident = policy.residentPages.find((page) => page.pageId === node.pageId)
                if (!point || !resident) return null
                const metadata = events.filter((fact) => eventPage(fact) === node.pageId).at(-1)
                const future = events.find(
                  (fact) => fact.type === 'future-evaluated' && fact.pageId === node.pageId,
                )
                const nru =
                  policy.metadata.kind === 'nru'
                    ? policy.metadata.classes.find((entry) => entry.pageId === node.pageId)
                    : null

                return (
                  <motion.div
                    key={node.nodeId}
                    data-node-id={node.nodeId}
                    data-page-id={node.pageId}
                    className={`mm-node ${activePage === node.pageId ? `is-${eventState(event)}` : ''} ${hand === node.nodeId ? 'is-hand' : ''}`}
                    initial={{ opacity: reducedMotion ? 1 : 0 }}
                    animate={{
                      opacity: 1,
                      left: point.x - NODE_WIDTH / 2,
                      top: point.y - NODE_HEIGHT / 2,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.25 }}
                  >
                    <div className="mm-node-label">
                      {node.nodeId === policy.headNodeId && 'Head '}
                      {node.nodeId === policy.tailNodeId && 'Tail '}
                      {hand === node.nodeId && '↓ Hand'}
                    </div>
                    <strong>Page {node.pageId}</strong>
                    <small>
                      Node #{node.nodeId} · Frame {node.frameIndex}
                    </small>
                    {(policy.algorithm === 'lfu' || policy.algorithm === 'mfu') && (
                      <span>Frequency: {resident.frequency}</span>
                    )}
                    {['clock', 'second-chance', 'nru'].includes(policy.algorithm) && (
                      <span>
                        R = {Number(resident.referenced)}
                        {policy.algorithm === 'nru' && ` · M = ${Number(resident.modified)}`}
                      </span>
                    )}
                    {nru && <span>Class {nru.class}</span>}
                    {future?.type === 'future-evaluated' && (
                      <span className="mm-event-fact">
                        {future.nextUse === null
                          ? 'Next: never again'
                          : `Next: +${future.nextUse + 1} refs`}
                      </span>
                    )}
                    {metadata?.type === 'reference-cleared' && (
                      <span className="mm-event-fact">Event: R → 0</span>
                    )}
                    {metadata?.type === 'metadata-updated' && (
                      <span className="mm-event-fact">
                        Event:{' '}
                        {policy.algorithm === 'lfu' || policy.algorithm === 'mfu'
                          ? `frequency → ${metadata.after.frequency}`
                          : `R → ${Number(metadata.after.referenced)}`}
                      </span>
                    )}
                    {activePage === node.pageId && (
                      <span className="mm-event-fact">{eventState(event)}</span>
                    )}
                    <small className="mm-node-links">
                      {doubly &&
                        `prev ${node.previousNodeId === null ? 'null' : `#${node.previousNodeId}`} · `}
                      next {node.nextNodeId === null ? 'null' : `#${node.nextNodeId}`}
                    </small>
                  </motion.div>
                )
              })}
            </Presence>
          </div>
        </div>
      )}
      {event && <div className="mm-event-caption">{describeEvent(event)}</div>}
      <details className="mm-text-state">
        <summary>Text representation of memory and links</summary>
        <ul>
          {policy.frames.map((frame) => (
            <li key={frame.index}>
              Frame {frame.index}:{' '}
              {frame.page
                ? `page ${frame.page.pageId}, ${frame.page.modified ? 'dirty' : 'clean'}`
                : 'empty'}
              .
            </li>
          ))}
        </ul>
        <ul>
          {policy.nodes.map((node) => (
            <li key={node.nodeId}>
              Node #{node.nodeId}: page {node.pageId}, frame {node.frameIndex}; next{' '}
              {node.nextNodeId === null ? 'null' : `#${node.nextNodeId}`}
              {node.previousNodeId !== undefined &&
                `; previous ${node.previousNodeId === null ? 'null' : `#${node.previousNodeId}`}`}
              {node.nodeId === policy.headNodeId && '; head'}
              {node.nodeId === policy.tailNodeId && '; tail'}
              {node.nodeId === hand && '; clock hand'}.
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
