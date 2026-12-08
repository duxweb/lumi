import type { Catalog } from '@json-render/core'
import { canDirective, canParams, checkSpecAccess, createCanDirective, lumiActionDefinitions, lumiComponentDefinitions, resolveSpecAccess, validateDocument } from '@duxweb/lumi/catalog'
import { defineCatalog } from '@json-render/core'
import { schema } from '@json-render/react/schema'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { canExpressionSchema, collectSpecAccessParams, resolveSpecAccess as resolveSpecAccessCore } from '../../src/core/can-directive'

const scope = { stateModel: {} }

describe('$can', () => {
  it('splits a permission name at its last separator', () => {
    expect(canParams('system.role.delete')).toEqual({ resource: 'system.role', action: 'delete' })
    expect(canParams('orders:edit')).toEqual({ resource: 'orders', action: 'edit' })
    expect(canParams('shop/orders:export')).toEqual({ resource: 'shop/orders', action: 'export' })
    expect(canParams({ resource: '/system/role/', action: 'delete' })).toEqual({ resource: 'system/role', action: 'delete' })
    // A name without a separator is a resource with no action, as a route-named backend splits it.
    expect(canParams('dashboard')).toEqual({ resource: 'dashboard', action: '' })
  })

  it('answers a prop value through the bound check, inverted by `not`', () => {
    const check = vi.fn(({ action }: { action: string }) => action === 'edit')
    const directive = createCanDirective(check)
    expect(directive.resolve({ $can: 'system.role.edit' }, scope)).toBe(true)
    expect(directive.resolve({ $can: 'system.role.delete' }, scope)).toBe(false)
    expect(directive.resolve({ $can: 'system.role.delete', not: true }, scope)).toBe(true)
    expect(directive.resolve({ $can: { resource: 'system/role', action: 'edit' } }, scope)).toBe(true)
    expect(check).toHaveBeenCalledWith({ resource: 'system.role', action: 'delete' })
    // Validation's own directive lets every check pass.
    expect(canDirective.resolve({ $can: 'a.b' }, scope)).toBe(true)
  })

  it('settles `visible` before the renderer sees it, alone and inside conditions', () => {
    const spec = {
      root: 'page',
      elements: {
        page: { type: 'Box', props: {}, children: ['a', 'b', 'c', 'd', 'e'] },
        a: { type: 'Box', props: {}, visible: { $can: 'role.delete' } },
        b: { type: 'Box', props: {}, visible: { $can: 'role.delete', not: true } },
        c: { type: 'Box', props: {}, visible: { $and: [{ $state: '/open' }, { $or: [{ $can: 'role.edit' }, { $item: 'own' }] }] } },
        d: { type: 'Box', props: {}, visible: [{ $state: '/open' }, { $can: 'role.edit' }] },
        e: { type: 'Box', props: {}, visible: { $state: '/open' } },
      },
    }
    const resolved = resolveSpecAccess(spec, ({ action }) => action === 'edit')
    expect(resolved.elements.a.visible).toBe(false)
    expect(resolved.elements.b.visible).toBe(true)
    expect(resolved.elements.c.visible).toEqual({ $and: [{ $state: '/open' }, { $or: [true, { $item: 'own' }] }] })
    // A list of conditions becomes an explicit AND once an answer stands in it.
    expect(resolved.elements.d.visible).toEqual({ $and: [{ $state: '/open' }, true] })
    expect(resolved.elements.e).toBe(spec.elements.e)
    expect(resolved.elements.page).toBe(spec.elements.page)
    // A malformed check hides the element instead of showing it.
    expect(resolveSpecAccess({ root: 'x', elements: { x: { type: 'Box', props: {}, visible: { $can: 'two words' } } } }, () => true).elements.x.visible).toBe(false)
  })

  it('returns the same Spec when no element asks', () => {
    const spec = { root: 'x', elements: { x: { type: 'Box', props: {}, visible: { $state: '/open' } }, y: { type: 'Box', props: {} } } }
    expect(resolveSpecAccess(spec, () => true)).toBe(spec)
    expect(checkSpecAccess(spec)).toEqual({ document: spec, issues: [] })
  })

  it('is accepted by document validation in `visible` and in props, and refused when malformed', () => {
    const catalog = defineCatalog(schema, {
      components: { ...lumiComponentDefinitions, Button: { props: z.strictObject({ label: z.string(), disabled: z.boolean().optional() }), events: ['press'] } },
      actions: lumiActionDefinitions,
    }) as unknown as Catalog
    const page = (button: Record<string, unknown>): unknown => ({ root: 'remove', elements: { remove: { type: 'Button', props: { label: 'Delete' }, ...button } } })
    expect(validateDocument(page({ visible: { $can: 'system.role.delete' } }), catalog)).toEqual({ valid: true, issues: [] })
    expect(validateDocument(page({ visible: { $and: [{ $state: '/ready' }, { $can: { resource: 'system/role', action: 'delete' } }] } }), catalog).valid).toBe(true)
    expect(validateDocument(page({ props: { label: 'Delete', disabled: { $can: 'system.role.delete', not: true } } }), catalog).valid).toBe(true)

    const unnamed = validateDocument(page({ visible: { $can: 'system..delete' } }), catalog)
    expect(unnamed.valid).toBe(false)
    expect(unnamed.issues).toEqual([expect.objectContaining({ code: 'invalid_can', path: '/elements/remove/visible' })])
    expect(validateDocument(page({ visible: { $can: 'system.role.delete', unless: true } }), catalog).valid).toBe(false)
    expect(validateDocument(page({ props: { label: 'Delete', disabled: { $can: 7 } } }), catalog).valid).toBe(false)
  })

  it('caches parsed `$can` expressions per object and collects spec access params', () => {
    const spec = {
      root: 'page',
      elements: {
        page: { type: 'Box', props: {}, children: ['a', 'b'] },
        a: { type: 'Box', props: {}, visible: { $can: 'orders.edit' } },
        b: { type: 'Box', props: {}, visible: { $and: [{ $state: '/ready' }, { $can: { resource: '/system/role/', action: 'delete' }, not: true }] } },
      },
    }
    const spy = vi.spyOn(canExpressionSchema, 'safeParse')
    try {
      const first = resolveSpecAccessCore(spec, () => false)
      const second = resolveSpecAccessCore(spec, () => true)
      expect(first.elements.a.visible).toBe(false)
      expect(second.elements.a.visible).toBe(true)
      expect(second.elements.b.visible).toEqual({ $and: [{ $state: '/ready' }, false] })
      // Each `$can` object is parsed once and served from the WeakMap cache thereafter.
      expect(spy).toHaveBeenCalledTimes(2)
      expect(collectSpecAccessParams(spec)).toEqual([
        { resource: 'orders', action: 'edit' },
        { resource: 'system/role', action: 'delete' },
      ])
      expect(spy).toHaveBeenCalledTimes(2)
    }
    finally {
      spy.mockRestore()
    }
  })
})
