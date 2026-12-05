import { afterEach, beforeEach, expect, vi } from 'vitest'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let consoleErrors: unknown[][] = []

beforeEach(() => {
  consoleErrors = []
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args)
  })
})

afterEach(() => {
  expect(consoleErrors, 'Unexpected console.error output').toEqual([])
  vi.restoreAllMocks()
})

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}

    unobserve(): void {}

    disconnect(): void {}
  }
}

if (typeof Element !== 'undefined' && typeof Element.prototype.scrollIntoView === 'undefined')
  Element.prototype.scrollIntoView = () => {}

// Node 26 defines globalThis.localStorage/sessionStorage getters that return
// undefined unless --localstorage-file is passed, which shadows jsdom's Storage.
const memoryStores = new WeakMap<Storage, Map<string, string>>()

function ensureStoragePrototype(): typeof Storage | undefined {
  if (typeof window === 'undefined')
    return undefined
  const StorageCtor = window.Storage ?? globalThis.Storage
  if (!StorageCtor)
    return undefined
  const storeFor = (target: Storage): Map<string, string> => {
    let store = memoryStores.get(target)
    if (!store) {
      store = new Map<string, string>()
      memoryStores.set(target, store)
    }
    return store
  }
  // Install memory-backed methods on Storage.prototype only when jsdom's Storage
  // is missing or non-functional, so vi.spyOn(Storage.prototype, ...) works.
  const proto = StorageCtor.prototype
  Object.defineProperties(proto, {
    length: {
      configurable: true,
      get() {
        return storeFor(this as Storage).size
      },
    },
    clear: {
      configurable: true,
      writable: true,
      value() {
        storeFor(this as Storage).clear()
      },
    },
    getItem: {
      configurable: true,
      writable: true,
      value(key: string) {
        const store = storeFor(this as Storage)
        return store.has(String(key)) ? store.get(String(key))! : null
      },
    },
    key: {
      configurable: true,
      writable: true,
      value(index: number) {
        return Array.from(storeFor(this as Storage).keys())[index] ?? null
      },
    },
    removeItem: {
      configurable: true,
      writable: true,
      value(key: string) {
        storeFor(this as Storage).delete(String(key))
      },
    },
    setItem: {
      configurable: true,
      writable: true,
      value(key: string, value: string) {
        storeFor(this as Storage).set(String(key), String(value))
      },
    },
  })
  return StorageCtor
}

if (typeof window !== 'undefined') {
  let storageProtoReady = false
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    let existing: Storage | undefined
    try {
      existing = window[name]
    }
    catch {
      existing = undefined
    }
    if (!existing || typeof existing.getItem !== 'function' || typeof existing.clear !== 'function') {
      if (!storageProtoReady) {
        ensureStoragePrototype()
        storageProtoReady = true
      }
      const StorageCtor = window.Storage ?? globalThis.Storage
      const storage = StorageCtor ? Object.create(StorageCtor.prototype) as Storage : ({} as Storage)
      memoryStores.set(storage, new Map())
      Object.defineProperty(window, name, { configurable: true, writable: true, value: storage })
      Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: storage })
    }
  }
}

// Node 26's undici Request performs a WebIDL brand check on AbortSignal that
// rejects jsdom's AbortSignal when react-router constructs client-side Requests.
if (typeof window !== 'undefined' && typeof globalThis.Request === 'function' && typeof globalThis.AbortController === 'function') {
  try {
    void new globalThis.Request('http://localhost/', { signal: new globalThis.AbortController().signal })
  }
  catch {
    const NativeRequest = globalThis.Request
    const NativeAbortSignal = new NativeRequest('http://localhost/').signal.constructor as typeof AbortSignal
    const PatchedRequest = function (input: RequestInfo | URL, init?: RequestInit): Request {
      try {
        return new NativeRequest(input, init)
      }
      catch (error) {
        if (error instanceof TypeError && init?.signal) {
          const { signal: foreignSignal, ...rest } = init
          const nativeSignal = foreignSignal.aborted ? NativeAbortSignal.abort(foreignSignal.reason) : undefined
          const req = new NativeRequest(input, nativeSignal ? { ...rest, signal: nativeSignal } : rest)
          Object.defineProperty(req, 'signal', { configurable: true, value: foreignSignal })
          return req
        }
        throw error
      }
    } as unknown as typeof Request
    PatchedRequest.prototype = NativeRequest.prototype
    Object.setPrototypeOf(PatchedRequest, NativeRequest)
    globalThis.Request = PatchedRequest
    if ('Request' in window)
      (window as unknown as { Request: typeof Request }).Request = PatchedRequest
  }
}
