import type { LinkedList } from '../data-structures/LinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import { resolveReference, validatePositiveInteger } from '../models/Page'
import type { MemoryFrame, PageId, PageReference, ResidentPage } from '../models/Page'
import type { PageAccessResult, PolicyEvent, ReplacementReason } from '../models/PageAccessResult'
import type { AlgorithmId, NodeSnapshot, PolicyMetadata, PolicySnapshot } from '../models/PolicySnapshot'
import type { AccessContext, PageReplacementPolicy } from './PageReplacementPolicy'

/** Mutable payload indirection lets Clock replace a page without replacing a node. */
export interface PageSlot {
  page: ResidentPage
}

export type PolicyNode = SinglyLinkedNode<PageSlot> & {
  readonly prev?: SinglyLinkedNode<PageSlot> | null
}

export interface Victim<Node> {
  node: Node
  reason: ReplacementReason
}

/** Shared memory semantics only; ordering and victim rules live in each policy. */
export abstract class PolicyBase<Node extends PolicyNode> implements PageReplacementPolicy {
  abstract readonly id: AlgorithmId
  abstract readonly displayName: string
  readonly capacity: number
  protected readonly list: LinkedList<PageSlot, Node>
  protected readonly lookup = new Map<PageId, Node>()
  protected sequence = 0
  #frames: (ResidentPage | null)[]
  #nodeIds = new WeakMap<SinglyLinkedNode<PageSlot>, number>()
  #nextNodeId = 1

  constructor(capacity: number, list: LinkedList<PageSlot, Node>) {
    validatePositiveInteger(capacity, 'Capacity')

    // JavaScript arrays cannot represent a frame count above this bound.
    if (capacity > 0xffffffff) {
      throw new RangeError('Capacity exceeds the maximum frame array length')
    }

    this.capacity = capacity
    this.list = list
    this.#frames = Array.from({ length: capacity }, () => null)
  }

  access(input: PageReference, context?: AccessContext): PageAccessResult {
    const reference = resolveReference(input)
    this.validateContext(context)

    if (this.sequence === Number.MAX_SAFE_INTEGER) {
      throw new RangeError('Logical sequence exhausted; reset the policy')
    }

    const events: PolicyEvent[] = []
    this.beforeAccess(events)
    this.sequence += 1
    events.push({ type: 'accessed', reference, sequence: this.sequence })
    const existing = this.lookup.get(reference.pageId)

    if (existing !== undefined) {
      const page = existing.value.page
      const before = { ...page }
      events.push({ type: 'hit', pageId: page.pageId })
      page.lastAccessAt = this.sequence
      page.frequency += 1
      page.referenced = true
      page.modified ||= reference.operation === 'write'
      events.push({ type: 'metadata-updated', before, after: { ...page } })
      this.onHit(existing, events)

      return {
        kind: 'hit', replacement: false, reference, sequence: this.sequence,
        frameIndex: page.frameIndex, page: { ...page }, events,
      }
    }

    events.push({ type: 'fault', pageId: reference.pageId })
    let frameIndex = this.list.size
    let victim: Victim<Node> | undefined
    let evicted: ResidentPage | undefined

    if (this.list.size === this.capacity) {
      victim = this.selectVictim(context, events)
      evicted = { ...victim.node.value.page }
      frameIndex = evicted.frameIndex
      events.push({ type: 'victim-selected', decision: { victim: { ...evicted }, reason: victim.reason } })
      this.lookup.delete(evicted.pageId)
      events.push({ type: 'evicted', page: { ...evicted } })

      if (evicted.modified) {
        events.push({ type: 'write-back-required', page: { ...evicted } })
      }
    } else {
      // Frames fill consecutively; there are no externally exposed unload operations.
      events.push({ type: 'empty-frame', frameIndex })
    }

    const page: ResidentPage = {
      pageId: reference.pageId, frameIndex, loadedAt: this.sequence,
      lastAccessAt: this.sequence, frequency: 1, referenced: true,
      modified: reference.operation === 'write',
    }
    const node = this.install(page, victim?.node, events)
    this.lookup.set(page.pageId, node)
    this.#frames[frameIndex] = page
    events.push({ type: 'loaded', page: { ...page } })

    if (victim !== undefined && evicted !== undefined) {
      return {
        kind: 'fault', replacement: true, reference, sequence: this.sequence,
        frameIndex, loaded: { ...page }, evicted, writeBackRequired: evicted.modified,
        decision: { victim: { ...evicted }, reason: victim.reason }, events,
      }
    }

    return {
      kind: 'fault', replacement: false, reference, sequence: this.sequence,
      frameIndex, loaded: { ...page }, events,
    }
  }

  reset(): void {
    this.list.clear()
    this.lookup.clear()
    this.#frames.fill(null)
    this.sequence = 0
    this.#nodeIds = new WeakMap()
    this.#nextNodeId = 1
    this.onReset()
  }

  getResidentPages(): readonly Readonly<ResidentPage>[] {

    return Array.from(this.list.traverse(), (node) => ({ ...node.value.page }))
  }

  getFrames(): readonly MemoryFrame[] {

    return this.#frames.map((page, index) => ({ index, page: page === null ? null : { ...page } }))
  }

  getOrdering(): readonly NodeSnapshot[] {

    return Array.from(this.list.traverse(), (node) => this.describeNode(node))
  }

  abstract getMetadata(): PolicyMetadata

  snapshot(): PolicySnapshot {

    return {
      algorithm: this.id, capacity: this.capacity, sequence: this.sequence,
      frames: this.getFrames(), residentPages: this.getResidentPages(), nodes: this.getOrdering(),
      headNodeId: this.nodeId(this.list.head), tailNodeId: this.nodeId(this.list.tail),
      metadata: this.getMetadata(),
    }
  }

  protected nodeId(node: SinglyLinkedNode<PageSlot> | null): number | null {
    if (node === null) {
      return null
    }

    let id = this.#nodeIds.get(node)

    if (id === undefined) {
      id = this.#nextNodeId++
      this.#nodeIds.set(node, id)
    }

    return id
  }

  protected describeNode(node: Node): NodeSnapshot {
    // All live nodes have an allocated identity; no live handles escape this class.
    const nodeId = this.nodeId(node)

    if (nodeId === null) {
      throw new Error('Cannot describe a missing node')
    }

    return {
      nodeId, pageId: node.value.page.pageId, frameIndex: node.value.page.frameIndex,
      nextNodeId: this.nodeId(node.next),
      ...(node.prev === undefined ? {} : { previousNodeId: this.nodeId(node.prev) }),
    }
  }

  protected requireHead(): Node {
    const head = this.list.head

    if (head === null) {
      throw new Error('Victim selection requires resident pages')
    }

    return head
  }

  protected install(page: ResidentPage, victim: Node | undefined, events: PolicyEvent[]): Node {
    if (victim !== undefined) {
      const node = this.describeNode(victim)
      this.list.remove(victim)
      events.push({ type: 'node-removed', node })
    }

    const node = this.list.append({ page })
    events.push({ type: 'node-inserted', node: this.describeNode(node) })

    return node
  }

  protected validateContext(context?: AccessContext): void {
    void context
  }

  protected beforeAccess(events: PolicyEvent[]): void {
    void events
  }

  protected onHit(node: Node, events: PolicyEvent[]): void {
    void node
    void events
  }

  protected onReset(): void {}

  protected abstract selectVictim(context: AccessContext | undefined, events: PolicyEvent[]): Victim<Node>
}
