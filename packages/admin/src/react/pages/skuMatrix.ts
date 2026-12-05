export interface SkuAttribute {
  name: string
  values: string[]
}

export interface SkuVariant {
  /** Stable identity of the combination, e.g. `Color:Red|Size:S`. */
  key: string
  options: Record<string, string>
  price?: number | null
  stock?: number | null
  sku?: string
  [field: string]: unknown
}

export interface SkuValue {
  attributes: SkuAttribute[]
  variants: SkuVariant[]
}

/** Attributes that take part in the matrix: named, with at least one value. */
export function activeAttributes(attributes: readonly SkuAttribute[]): SkuAttribute[] {
  const seen = new Set<string>()
  return attributes.flatMap((attribute) => {
    const name = attribute.name.trim()
    const values = [...new Set(attribute.values.map(value => value.trim()).filter(Boolean))]
    if (!name || !values.length || seen.has(name))
      return []
    seen.add(name)
    return [{ name, values }]
  })
}

/** Every combination of the active attributes' values, in attribute order. */
export function skuCombinations(attributes: readonly SkuAttribute[]): Record<string, string>[] {
  const active = activeAttributes(attributes)
  if (!active.length)
    return []
  return active.reduce<Record<string, string>[]>(
    (combos, attribute) => combos.flatMap(combo => attribute.values.map(value => ({ ...combo, [attribute.name]: value }))),
    [{}],
  )
}

/** The stable key of a SKU variant: `name:value|name:value`, or a JSON tuple array when any name/value contains `:`, `|` or starts with `[`. */
export function variantKey(options: Record<string, string>): string {
  const entries = Object.entries(options)
  const needsTuple = entries.some(([name, value]) => name.includes(':') || name.includes('|') || value.includes(':') || value.includes('|'))
    || (entries[0]?.[0].startsWith('[') ?? false)
  if (needsTuple)
    return JSON.stringify(entries)
  return entries.map(([name, value]) => `${name}:${value}`).join('|')
}

/**
 * Regenerates the variant rows for `attributes`, carrying the entered price,
 * stock and fields over from `previous` where a combination survives. A row
 * whose attribute set changed inherits from the closest old row that agrees on
 * every shared attribute; the `sku` code is only inherited once, so codes stay unique.
 * `defaults` fills the fields a row did not inherit.
 */
export function buildSkuVariants(attributes: readonly SkuAttribute[], previous: readonly SkuVariant[] = [], defaults: Record<string, unknown> = { price: null, stock: null }): SkuVariant[] {
  const byKey = new Map<string, SkuVariant>()
  for (const variant of previous) {
    if (!byKey.has(variant.key))
      byKey.set(variant.key, variant)
    if (variant.options) {
      const canonical = variantKey(variant.options)
      if (!byKey.has(canonical))
        byKey.set(canonical, variant)
    }
  }
  const active = activeAttributes(attributes)
  const activeNames = active.map(attribute => attribute.name)
  const combos = skuCombinations(active)
  // Group previous variants by their shared attribute subset (largest first) for O(1) inheritance lookup.
  const bucketMap = new Map<string, { names: string[], index: Map<string, SkuVariant> }>()
  if (activeNames.length > 0 && previous.length > 0) {
    for (const candidate of previous) {
      const opts = candidate.options
      if (!opts)
        continue
      const shared = activeNames.filter(name => Object.hasOwn(opts, name))
      if (shared.length === 0)
        continue
      const sig = JSON.stringify(shared)
      let bucket = bucketMap.get(sig)
      if (!bucket) {
        bucket = { names: shared, index: new Map() }
        bucketMap.set(sig, bucket)
      }
      const valKey = JSON.stringify(shared.map(name => opts[name]))
      if (!bucket.index.has(valKey))
        bucket.index.set(valKey, candidate)
    }
  }
  const buckets = [...bucketMap.values()].sort((left, right) => right.names.length - left.names.length)
  // Codes of rows that survive unchanged stay with them.
  const usedCodes = new Set(combos.flatMap((options) => {
    const sku = byKey.get(variantKey(options))?.sku
    return typeof sku === 'string' && sku ? [sku] : []
  }))
  return combos.map((options) => {
    const key = variantKey(options)
    const exact = byKey.get(key)
    let source = exact
    if (!source) {
      for (const bucket of buckets) {
        const hit = bucket.index.get(JSON.stringify(bucket.names.map(name => options[name])))
        if (hit) {
          source = hit
          break
        }
      }
    }
    const { key: _key, options: _options, sku, ...fields } = source ?? {}
    const code = typeof sku !== 'string' || !sku ? '' : exact ? sku : usedCodes.has(sku) ? '' : sku
    if (code)
      usedCodes.add(code)
    const inherited = Object.fromEntries(Object.entries(fields).filter(([, field]) => field !== undefined))
    return { ...structuredClone(defaults), ...inherited, sku: code, key, options }
  })
}
