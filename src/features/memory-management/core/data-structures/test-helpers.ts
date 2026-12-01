import { expect } from 'vitest'
import type { LinkedList } from './LinkedList'
import type { SinglyLinkedNode } from './nodes'

/** Check identity and links with bounded reads, even if an implementation is broken. */
export function expectStructure<T, Node extends SinglyLinkedNode<T>>(
  list: LinkedList<T, Node>,
  expected: readonly Node[],
  circular = false,
): void {
  expect(list.size).toBe(expected.length)
  expect(list.isEmpty()).toBe(expected.length === 0)
  expect(list.head).toBe(expected[0] ?? null)
  expect(list.tail).toBe(expected.at(-1) ?? null)

  let current: SinglyLinkedNode<T> | null = list.head
  const traversal = list.traverse()

  for (const [index, node] of expected.entries()) {
    const step = traversal.next()

    expect(current).toBe(node)
    expect(step.done).toBe(false)
    expect(step.value).toBe(node)
    expect(node.next).toBe(expected[index + 1] ?? (circular ? list.head : null))

    if ('prev' in node) {
      expect(node.prev).toBe(expected[index - 1] ?? null)
    }

    current = node.next
  }

  expect(current).toBe(circular && expected.length > 0 ? list.head : null)
  expect(traversal.next().done).toBe(true)
  expect(list.toArray()).toEqual(expected.map((node) => node.value))
}
