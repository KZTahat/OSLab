/** Shared operations; specialized movement and circular access stay on their lists. */
export interface LinkedList<T, Node> {
  readonly head: Node | null
  readonly tail: Node | null
  readonly size: number

  isEmpty(): boolean

  append(value: T): Node

  prepend(value: T): Node

  removeHead(): Node | null

  removeTail(): Node | null

  remove(node: Node): Node | null

  find(predicate: (value: T, node: Node) => boolean): Node | null

  traverse(): IterableIterator<Node>

  clear(): void

  toArray(): T[]
}
