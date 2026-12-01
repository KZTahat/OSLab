/** A public view of a singly linked node. Only its owning list changes links. */
export interface SinglyLinkedNode<T> {
  readonly value: T
  readonly next: SinglyLinkedNode<T> | null
}

/** A public view of a doubly linked node, with links in both directions. */
export interface DoublyLinkedNode<T> {
  readonly value: T
  readonly next: DoublyLinkedNode<T> | null
  readonly prev: DoublyLinkedNode<T> | null
}
