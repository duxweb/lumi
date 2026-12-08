import type { DirectiveDefinition } from '@json-render/core'
import type { CanParams } from './providers/access.js'
import { z } from 'zod'
import { normalizeResource } from './path.js'

/** A permission as one name: the resource, a `.` or `:`, then the action, e.g. `system.role.delete` or `orders:edit`. */
const permissionName = z.string().regex(/^[^.:\s]+(?:[.:][^.:\s]+)*$/, 'a permission name such as system.role.delete')

/**
 * `{ "$can": "system.role.delete" }` is true when the access provider allows
 * the reader that permission, and false while it is being asked or without a
 * session. The name splits at its last `.` or `:` into the resource and the
 * action (a name without one is a resource with no action, as a backend that
 * names permissions after routes splits them);
 * `{ "$can": { "resource": "system/role", "action": "delete" } }` names them
 * apart. `not: true` inverts the answer, e.g. for `disabled`.
 *
 * It stands in an element's `visible` (alone or inside `$and` / `$or`) and as
 * a prop value. Without an access provider every check passes, like `useCan`.
 */
export const canExpressionSchema = z.strictObject({
  $can: z.union([
    permissionName,
    z.strictObject({
      resource: z.string().min(1),
      action: z.string(),
      params: z.record(z.string(), z.unknown()).optional(),
    }),
  ]),
  not: z.boolean().optional(),
})

export type CanExpression = z.infer<typeof canExpressionSchema>
export type CanTarget = CanExpression['$can']

/** Answers a check at once: the cached answer of the access provider, false until it is known. */
export type CanCheck = (params: CanParams) => boolean

/** The `{ resource, action }` a `$can` target asks the access provider about. */
export function canParams(target: CanTarget | CanParams): CanParams {
  if (typeof target !== 'string')
    return { ...target, resource: normalizeResource(target.resource) }
  const at = Math.max(target.lastIndexOf('.'), target.lastIndexOf(':'))
  return at < 0
    ? { resource: normalizeResource(target), action: '' }
    : { resource: normalizeResource(target.slice(0, at)), action: target.slice(at + 1) }
}

function answer(value: CanExpression, check: CanCheck): boolean {
  const allowed = check(canParams(value.$can))
  return value.not === true ? !allowed : allowed
}

/** The `$can` directive for prop values, bound to a check; the Lumi provider binds the access provider's answers. */
export function createCanDirective(check: CanCheck): DirectiveDefinition<typeof canExpressionSchema> {
  return {
    name: '$can',
    description: 'Permission check: { "$can": "system.role.delete", "not"?: true }, or { "$can": { "resource", "action" } }. True when the reader may.',
    schema: canExpressionSchema,
    resolve: value => answer(value, check),
  }
}

/** The directive as validation knows it, where every check passes. */
export const canDirective: DirectiveDefinition = createCanDirective(() => true) as DirectiveDefinition

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * A `visible` condition with each `$can` replaced by what `resolve` returns
 * for it. Upstream evaluates `visible` itself and knows no directives, so the
 * checks are settled before the Spec reaches the renderer. A condition
 * without `$can` is returned as it is.
 */
function mapCanConditions(condition: unknown, resolve: (expression: Record<string, unknown>) => unknown): unknown {
  if (Array.isArray(condition)) {
    const next = condition.map(item => mapCanConditions(item, resolve))
    // A list is an implicit AND of state conditions; with an answer among them it becomes an explicit one.
    return next.some((item, index) => item !== condition[index]) ? { $and: next } : condition
  }
  if (!isRecord(condition))
    return condition
  if ('$can' in condition)
    return resolve(condition)
  for (const key of ['$and', '$or'] as const) {
    const list = condition[key]
    if (Array.isArray(list)) {
      const next = list.map(item => mapCanConditions(item, resolve))
      return next.some((item, index) => item !== list[index]) ? { ...condition, [key]: next } : condition
    }
  }
  return condition
}

function mapVisible<T>(document: T, resolve: (expression: Record<string, unknown>, element: string) => unknown): T {
  if (!isRecord(document) || !isRecord(document.elements))
    return document
  let changed = false
  const elements = Object.fromEntries(Object.entries(document.elements).map(([key, element]) => {
    if (!isRecord(element) || element.visible === undefined)
      return [key, element]
    const visible = mapCanConditions(element.visible, expression => resolve(expression, key))
    if (visible === element.visible)
      return [key, element]
    changed = true
    return [key, { ...element, visible }]
  }))
  return changed ? { ...document, elements } as T : document
}

interface ParsedCan {
  params: CanParams
  not: boolean
}

const parsedCanCache = new WeakMap<object, ParsedCan | null>()
const specAccessParamsCache = new WeakMap<object, readonly CanParams[]>()

function parseCanExpression(expression: Record<string, unknown>): ParsedCan | null {
  if (parsedCanCache.has(expression))
    return parsedCanCache.get(expression)!
  const parsed = canExpressionSchema.safeParse(expression)
  const result = parsed.success
    ? { params: canParams(parsed.data.$can), not: parsed.data.not === true }
    : null
  parsedCanCache.set(expression, result)
  return result
}

/**
 * Every valid `$can` target referenced in an element's `visible` condition,
 * cached per Spec object so access subscriptions can stay scoped to the Spec.
 */
export function collectSpecAccessParams(spec: unknown): readonly CanParams[] {
  if (!isRecord(spec))
    return []
  const cached = specAccessParamsCache.get(spec)
  if (cached)
    return cached
  const params: CanParams[] = []
  mapVisible(spec, (expression) => {
    const parsed = parseCanExpression(expression)
    if (parsed)
      params.push(parsed.params)
    return expression
  })
  specAccessParamsCache.set(spec, params)
  return params
}

/**
 * The Spec with every `$can` in an element's `visible` answered by `check`,
 * ready for the native renderer. The same object comes back when no element
 * asks, so a memo keyed by it stays put.
 */
export function resolveSpecAccess<T>(spec: T, check: CanCheck): T {
  return mapVisible(spec, (expression) => {
    const parsed = parseCanExpression(expression)
    // The loader refuses a malformed check; one that slips through hides the element.
    if (!parsed)
      return false
    const allowed = check(parsed.params)
    return parsed.not ? !allowed : allowed
  })
}

export interface CanExpressionIssue {
  /** JSON Pointer of the element's `visible`. */
  path: string
  message: string
}

/**
 * For validation: the document with each `$can` in `visible` replaced by
 * `true`, which upstream's own checks accept, and the checks that are not
 * well formed.
 */
export function checkSpecAccess<T>(document: T): { document: T, issues: CanExpressionIssue[] } {
  const issues: CanExpressionIssue[] = []
  const checked = mapVisible(document, (expression, element) => {
    const parsed = canExpressionSchema.safeParse(expression)
    if (!parsed.success) {
      const path = `/elements/${element.replaceAll('~', '~0').replaceAll('/', '~1')}/visible`
      for (const issue of parsed.error.issues)
        issues.push({ path, message: `${issue.path.length ? issue.path.join('.') : '$can'}: ${issue.message}` })
    }
    return true
  })
  return { document: checked, issues }
}
