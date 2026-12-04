/** Moves one row, returning a new array. */
export function moveRow<T>(rows: readonly T[], from: number, to: number): T[] {
  const next = [...rows]
  const [row] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(next.length, to)), 0, row!)
  return next
}
