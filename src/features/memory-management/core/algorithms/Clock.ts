import { CircularLinkedList } from '../data-structures/CircularLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import type { ResidentPage } from '../models/Page'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { AccessContext } from './PageReplacementPolicy'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export class Clock extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'clock'
  readonly displayName = 'Clock Page Replacement'
  #ring: CircularLinkedList<PageSlot>
  #hand: SinglyLinkedNode<PageSlot> | null = null

  constructor(capacity: number) {
    const list = new CircularLinkedList<PageSlot>()
    super(capacity, list)
    this.#ring = list
  }

  getMetadata(): PolicyMetadata {

    return { kind: this.id, handNodeId: this.nodeId(this.#hand) }
  }

  protected onReset(): void {
    this.#hand = null
  }

  protected install(
    page: ResidentPage,
    victim: SinglyLinkedNode<PageSlot> | undefined,
    events: PolicyEvent[],
  ): SinglyLinkedNode<PageSlot> {
    if (victim === undefined) {
      const node = super.install(page, undefined, events)

      // While filling frames, retain the oldest candidate so Clock and the queue agree.
      if (this.#hand === null) {
        this.#hand = node
        events.push({ type: 'hand-advanced', before: null, after: this.nodeId(node) })
      }

      return node
    }

    const before = this.describeNode(victim)
    // Mutate the holder, not the readonly node.value or any list link.
    victim.value.page = page
    events.push({ type: 'node-reused', before, after: this.describeNode(victim) })
    this.advanceHand(victim, events)

    return victim
  }

  protected selectVictim(
    _context: AccessContext | undefined,
    events: PolicyEvent[],
  ): Victim<SinglyLinkedNode<PageSlot>> {
    for (let inspected = 0; inspected <= this.list.size; inspected += 1) {
      const node = this.#hand

      if (node === null) {
        throw new Error('Clock hand is missing from a full ring')
      }

      const page = node.value.page
      events.push({ type: 'candidate-inspected', pageId: page.pageId, nodeId: this.describeNode(node).nodeId, referenced: page.referenced })

      if (!page.referenced) {
        return { node, reason: { kind: 'reference-bit-zero' } }
      }

      page.referenced = false
      events.push({ type: 'reference-cleared', pageId: page.pageId, cause: this.id })
      this.advanceHand(node, events)
    }

    throw new Error('Clock failed to find an unreferenced page')
  }

  private advanceHand(node: SinglyLinkedNode<PageSlot>, events: PolicyEvent[]): void {
    const before = this.nodeId(node)
    this.#hand = this.#ring.getNext(node)
    events.push({ type: 'hand-advanced', before, after: this.nodeId(this.#hand) })
  }
}
