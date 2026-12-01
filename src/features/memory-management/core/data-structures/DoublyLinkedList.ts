import type { LinkedList } from './LinkedList'
import type { DoublyLinkedNode } from './nodes'

interface MutableNode<T> {
  value: T
  next: MutableNode<T> | null
  prev: MutableNode<T> | null
}

/** Bidirectional links support O(1) removal and movement of known member nodes. */
export class DoublyLinkedList<T> implements LinkedList<T, DoublyLinkedNode<T>> {
  #head: MutableNode<T> | null = null
  #tail: MutableNode<T> | null = null
  #size = 0
  #version = 0

  // This lookup validates ownership; node links, not the map, define list order.
  #members = new WeakMap<DoublyLinkedNode<T>, MutableNode<T>>()

  get head(): DoublyLinkedNode<T> | null {

    return this.#head
  }

  get tail(): DoublyLinkedNode<T> | null {

    return this.#tail
  }

  get size(): number {

    return this.#size
  }

  isEmpty(): boolean {

    return this.#size === 0
  }

  append(value: T): DoublyLinkedNode<T> {
    const node: MutableNode<T> = { value, next: null, prev: this.#tail }

    if (this.#tail === null) {
      this.#head = node
    } else {
      this.#tail.next = node
    }

    this.#tail = node
    this.#members.set(node, node)
    this.#size += 1
    this.#version += 1

    return node
  }

  prepend(value: T): DoublyLinkedNode<T> {
    const node: MutableNode<T> = { value, next: this.#head, prev: null }

    if (this.#head === null) {
      this.#tail = node
    } else {
      this.#head.prev = node
    }

    this.#head = node
    this.#members.set(node, node)
    this.#size += 1
    this.#version += 1

    return node
  }

  removeHead(): DoublyLinkedNode<T> | null {
    if (this.#head === null) {

      return null
    }

    return this.remove(this.#head)
  }

  removeTail(): DoublyLinkedNode<T> | null {
    if (this.#tail === null) {

      return null
    }

    return this.remove(this.#tail)
  }

  /** O(1) ownership lookup and unlinking; foreign or removed nodes return null. */
  remove(node: DoublyLinkedNode<T>): DoublyLinkedNode<T> | null {
    const member = this.#members.get(node)

    if (member === undefined) {

      return null
    }

    this.#unlink(member)
    this.#members.delete(member)
    this.#size -= 1
    this.#version += 1

    return member
  }

  /** O(1); preserves identity and size. Returns false for nonmembers. */
  moveToHead(node: DoublyLinkedNode<T>): boolean {
    const member = this.#members.get(node)

    if (member === undefined) {

      return false
    }

    if (member === this.#head) {

      return true
    }

    this.#unlink(member)
    member.next = this.#head

    if (this.#head !== null) {
      this.#head.prev = member
    }

    this.#head = member
    this.#version += 1

    return true
  }

  /** O(1); preserves identity and size. Returns false for nonmembers. */
  moveToTail(node: DoublyLinkedNode<T>): boolean {
    const member = this.#members.get(node)

    if (member === undefined) {

      return false
    }

    if (member === this.#tail) {

      return true
    }

    this.#unlink(member)
    member.prev = this.#tail

    if (this.#tail !== null) {
      this.#tail.next = member
    }

    this.#tail = member
    this.#version += 1

    return true
  }

  /** O(n) search; predicates must not structurally modify this list. */
  find(predicate: (value: T, node: DoublyLinkedNode<T>) => boolean): DoublyLinkedNode<T> | null {
    const version = this.#version

    for (const node of this.traverse()) {
      const matches = predicate(node.value, node)

      this.#assertUnchanged(version)

      if (matches) {

        return node
      }
    }

    return null
  }

  /** Visits head to tail in O(n), using O(1) iterator space. */
  *traverse(): IterableIterator<DoublyLinkedNode<T>> {
    const version = this.#version
    let node = this.#head

    while (node !== null) {
      yield node
      this.#assertUnchanged(version)
      node = node.next
    }
  }

  /** Visits tail to head in O(n), using O(1) iterator space. */
  *traverseBackward(): IterableIterator<DoublyLinkedNode<T>> {
    const version = this.#version
    let node = this.#tail

    while (node !== null) {
      yield node
      this.#assertUnchanged(version)
      node = node.prev
    }
  }

  /** O(n): detach both links of every node and invalidate all memberships. */
  clear(): void {
    if (this.isEmpty()) {
      return
    }

    let node = this.#head

    while (node !== null) {
      const next = node.next
      node.next = null
      node.prev = null
      node = next
    }

    this.#head = null
    this.#tail = null
    this.#size = 0
    this.#members = new WeakMap()
    this.#version += 1
  }

  /** O(n) time and output space; object values are shared, not cloned. */
  toArray(): T[] {

    return Array.from(this.traverse(), (node) => node.value)
  }

  /** Reconnect neighbors and detach the node without changing ownership or size. */
  #unlink(node: MutableNode<T>): void {
    if (node.prev === null) {
      this.#head = node.next
    } else {
      node.prev.next = node.next
    }

    if (node.next === null) {
      this.#tail = node.prev
    } else {
      node.next.prev = node.prev
    }

    node.next = null
    node.prev = null
  }

  #assertUnchanged(version: number): void {
    if (version !== this.#version) {
      throw new Error('List changed during traversal or search')
    }
  }
}
