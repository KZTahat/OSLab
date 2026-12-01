import type { LinkedList } from './LinkedList'
import type { SinglyLinkedNode } from './nodes'

interface MutableNode<T> {
  value: T
  next: MutableNode<T> | null
}

/** A linear chain of nodes, with O(1) insertion at either endpoint. */
export class SinglyLinkedList<T> implements LinkedList<T, SinglyLinkedNode<T>> {
  #head: MutableNode<T> | null = null
  #tail: MutableNode<T> | null = null
  #size = 0
  #version = 0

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
    const node: MutableNode<T> = { value, next: null }

    if (this.#tail === null) {
      this.#head = node
    } else {
      this.#tail.next = node
    }

    this.#tail = node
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
    this.#size += 1
    this.#version += 1

    return node
  }

  removeHead(): SinglyLinkedNode<T> | null {
    const node = this.#head

    if (node === null) {

      return null
    }

    this.#head = node.next
    this.#size -= 1

    if (this.#head === null) {
      this.#tail = null
    }

    node.next = null
    this.#version += 1

    return node
  }

  /** O(n): a singly linked tail does not store its predecessor. */
  removeTail(): SinglyLinkedNode<T> | null {
    if (this.#tail === null) {

      return null
    }

    return this.remove(this.#tail)
  }

  /** O(n) in general: find the predecessor by following actual node links. */
  remove(node: SinglyLinkedNode<T>): SinglyLinkedNode<T> | null {
    if (node === this.#head) {

      return this.removeHead()
    }

    let previous = this.#head

    while (previous !== null && previous.next !== null) {
      const current = previous.next

      if (current === node) {
        previous.next = current.next

        if (current === this.#tail) {
          this.#tail = previous
        }

        current.next = null
        this.#size -= 1
        this.#version += 1

        return current
      }

      previous = current
    }

    return null
  }

  /** O(n) search; predicates must not structurally modify this list. */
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

  /** Yields live node references. Mutation after iteration starts fails on resume. */
  *traverse(): IterableIterator<SinglyLinkedNode<T>> {
    const version = this.#version
    let node = this.#head

    while (node !== null) {
      yield node
      this.#assertUnchanged(version)
      node = node.next
    }
  }

  /** O(n): detach all links, including links on externally retained nodes. */
  clear(): void {
    if (this.isEmpty()) {
      return
    }

    let node = this.#head

    while (node !== null) {
      const next = node.next
      node.next = null
      node = next
    }

    this.#head = null
    this.#tail = null
    this.#size = 0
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
