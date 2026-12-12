interface LocalStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

/** Access to the storage object itself can throw in blocked browser contexts. */
export function localStorageIfAvailable(): LocalStorage | undefined {
  try {
    return (globalThis as { localStorage?: LocalStorage }).localStorage
  }
  catch {
    return undefined
  }
}
