/** Every vertical bar needs a distinct band in its category. */
export function validColumnGroups(points: readonly { label: string, series?: string }[]): boolean {
  const grouped = points.some(point => point.series !== undefined)
  const groups = new Map<string, Set<string>>()
  for (const { label, series = '' } of points) {
    if (grouped && !series.trim())
      return false
    let names = groups.get(label)
    if (!names) {
      names = new Set<string>()
      groups.set(label, names)
    }
    if (names.has(series))
      return false
    names.add(series)
  }
  return true
}
