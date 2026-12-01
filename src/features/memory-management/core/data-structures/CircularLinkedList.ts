import type { LinkedList } from './LinkedList'
import type { SinglyLinkedNode } from './nodes'

interface MutableNode<T> {
  value: T
  next: MutableNode<T> | null
}

/** A singly linked ring: every nonempty list maintains tail.next === head. */
export class CircularLinkedList<T> implements LinkedList<T, SinglyLinkedNode<T>> {
  #head: MutableNode<T> | null = null
  #tail: MutableNode<T> | null = null
  #size = 0
  #version = 0

  // Supports safe O(1) cursor advancement without storing order outside the links.
  #members = new WeakSet<SinglyLinkedNode<T>>()

  get head(): SinglyLinkedNode<T> | null {

    return this.#head
  }

  get tail(): SinglyLinkedNode<T> | null {

    return this.#tail
  }

  get size(): number {

    return this.#size
  }

  isEmpty(): boolean {

    return this.#size === 0
  }

  append(value: T): SinglyLinkedNode<T> {
    const node: MutableNode<T> = { value, next: this.#head }

    if (this.#tail === null) {
      this.#head = node
      node.next = node
    } else {
      this.#tail.next = node
    }

    this.#tail = node
    this.#members.add(node)
    this.#size += 1
    this.#version += 1

    return node
  }

  prepend(value: T): SinglyLinkedNode<T> {
    const node: MutableNode<T> = { value, next: this.#head }

    if (this.#tail === null) {
      this.#tail = node
    }

    this.#head = node
    this.#tail.next = node
    this.#members.add(node)
    this.#size += 1
    this.#version += 1

    return node
  }

  removeHead(): SinglyLinkedNode<T> | null {
    const node = this.#head

    if (node === null || this.#tail === null) {

      return null
    }

    if (this.#size === 1) {
      this.#head = null
      this.#tail = null
    } else {
      this.#head = node.next
      this.#tail.next = this.#head
    }

    node.next = null
    this.#members.delete(node)
    this.#size -= 1
    this.#version += 1

    return node
  }

  /** O(n): locate the predecessor of the tail. */
  removeTail(): SinglyLinkedNode<T> | null {
    if (this.#tail === null) {

      return null
    }

    return this.remove(this.#tail)
  }

  /** O(n) for a non-head member; O(1) to reject a nonmember. */
  remove(node: SinglyLinkedNode<T>): SinglyLinkedNode<T> | null {
    if (!this.#members.has(node)) {

      return null
    }

    if (node === this.#head) {

      return this.removeHead()
    }

    let previous = this.#head

    // The size bound prevents a missing match from circling indefinitely.
    for (let visited = 0; visited < this.#size && previous !== null; visited += 1) {
      const current = previous.next

      if (current !== null && current === node) {
        previous.next = current.next

        if (current === this.#tail) {
          this.#tail = previous
        }

        current.next = null
        this.#members.delete(current)
        this.#size -= 1
        this.#version += 1

        return current
      }

      previous = current
    }

    return null
  }

  /** O(1); a future cursor can advance around the ring without owning a policy. */
  getNext(node: SinglyLinkedNode<T>): SinglyLinkedNode<T> | null {
    if (!this.#members.has(node)) {

      return null
    }

    return node.next
  }

  /** Searches at most one lap, returning the first match from the head. */
  find(predicate: (value: T, node: SinglyLinkedNode<T>) => boolean): SinglyLinkedNode<T> | null {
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

  /** One lap only. Termination is bounded by size, not a null link. */
  *traverse(): IterableIterator<SinglyLinkedNode<T>> {
    const version = this.#version
    const size = this.#size
    let node = this.#head

    for (let visited = 0; visited < size && node !== null; visited += 1) {
      yield node
      this.#assertUnchanged(version)
      node = node.next
    }
  }

  /** O(n): break every link in one bounded lap and invalidate memberships. */
  clear(): void {
    if (this.isEmpty()) {
      return
    }

    let node = this.#head

    for (let visited = 0; visited < this.#size && node !== null; visited += 1) {
      const next = node.next
      node.next = null
      node = next
    }

    this.#head = null
    this.#tail = null
    this.#size = 0
    this.#members = new WeakSet()
    this.#version += 1
  }

  /** O(n) time and output space; object values are shared, not cloned. */
  toArray(): T[] {

    return Array.from(this.traverse(), (node) => node.value)
  }

  #assertUnchanged(version: number): void {
    if (version !== this.#version) {
      throw new Error('List changed during traversal or search')
    }
  }
}
