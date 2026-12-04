import type { FilePickerFolder, FilePickerGridItem, FilePickerId } from '@duxweb/lumi-ui'

export interface LibraryFile extends FilePickerGridItem {
  folderId: FilePickerId | null
  createdAt: number
}

export interface LibraryFilter {
  folderId: FilePickerId | null
  kind: string
  query: string
}

export const LIBRARY_FOLDERS: readonly FilePickerFolder[] = [
  { id: 'brand', name: 'Brand' },
  { id: 'products', name: 'Products' },
  { id: 'documents', name: 'Documents' },
  { id: 'empty', name: 'Empty folder' },
  { id: 'campaigns', name: 'Campaigns', parentId: 'brand' },
  { id: 'logos', name: 'Logos', parentId: 'brand' },
  { id: 'spring-launch', name: 'Spring launch', parentId: 'campaigns' },
  { id: 'key-visuals', name: 'Key visuals', parentId: 'spring-launch' },
  { id: 'apparel', name: 'Apparel', parentId: 'products' },
  { id: 'contracts', name: 'Contracts', parentId: 'documents' },
]

export const MAX_BYTES = 2 * 1024 * 1024
export const ACCEPT = 'image/*,application/pdf'

function swatch(hue: number, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 62%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 65% 42%)"/></linearGradient></defs><rect width="320" height="240" fill="url(#g)"/><circle cx="248" cy="64" r="28" fill="rgba(255,255,255,.55)"/><path d="M0 200 L90 120 L160 180 L220 130 L320 210 L320 240 L0 240Z" fill="rgba(0,0,0,.18)"/><text x="20" y="40" font-family="system-ui,sans-serif" font-size="20" font-weight="600" fill="rgba(255,255,255,.92)">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const LIBRARY_SEED: LibraryFile[] = [
  { id: 'f-101', name: 'hero-banner.png', mime: 'image/png', size: 482_133, url: swatch(212, 'Hero'), createdAt: 11, folderId: null },
  { id: 'f-102', name: 'product-shot-01.jpg', mime: 'image/jpeg', size: 912_400, url: swatch(28, 'Product 01'), createdAt: 10, folderId: 'products' },
  { id: 'f-103', name: 'product-shot-02.jpg', mime: 'image/jpeg', size: 877_019, url: swatch(340, 'Product 02'), createdAt: 9, folderId: 'products' },
  { id: 'f-104', name: 'team-offsite.webp', mime: 'image/webp', size: 1_204_551, url: swatch(150, 'Team'), createdAt: 8, folderId: 'brand' },
  { id: 'f-105', name: 'pricing-2026.pdf', mime: 'application/pdf', size: 233_870, url: null, createdAt: 7, folderId: null },
  { id: 'f-106', name: 'logo-mark.svg', mime: 'image/svg+xml', size: 4_812, url: swatch(262, 'Logo'), createdAt: 6, folderId: 'brand' },
  { id: 'f-107', name: 'warehouse-map.png', mime: 'image/png', size: 655_302, url: swatch(96, 'Map'), createdAt: 5, folderId: 'documents' },
  { id: 'f-108', name: 'contract-template.pdf', mime: 'application/pdf', size: 188_004, url: null, createdAt: 4, folderId: 'documents' },
  { id: 'f-109', name: 'newsletter-header.jpg', mime: 'image/jpeg', size: 702_441, url: swatch(190, 'Newsletter'), createdAt: 3, folderId: 'campaigns' },
  { id: 'f-110', name: 'store-front.jpg', mime: 'image/jpeg', size: 1_530_117, url: swatch(8, 'Store'), createdAt: 2, folderId: null },
  { id: 'f-111', name: 'logo-wordmark.png', mime: 'image/png', size: 38_220, url: swatch(282, 'Wordmark'), createdAt: 1, folderId: 'logos' },
  { id: 'f-112', name: 'spring-brief.pdf', mime: 'application/pdf', size: 146_902, url: null, createdAt: 1, folderId: 'spring-launch' },
  { id: 'f-113', name: 'spring-kv-wide.jpg', mime: 'image/jpeg', size: 1_102_330, url: swatch(120, 'Spring KV'), createdAt: 1, folderId: 'key-visuals' },
  { id: 'f-114', name: 'spring-kv-square.jpg', mime: 'image/jpeg', size: 864_015, url: swatch(320, 'Spring KV 1:1'), createdAt: 0, folderId: 'key-visuals' },
  { id: 'f-115', name: 'apparel-lookbook.jpg', mime: 'image/jpeg', size: 990_471, url: swatch(48, 'Lookbook'), createdAt: 1, folderId: 'apparel' },
  { id: 'f-116', name: 'supplier-nda.pdf', mime: 'application/pdf', size: 97_310, url: null, createdAt: 1, folderId: 'contracts' },
]

export function libraryKind(file: LibraryFile): string {
  return file.kind ?? (file.mime?.startsWith('image/') ? 'image' : file.mime === 'application/pdf' ? 'document' : 'other')
}

export function matchesLibraryFile(file: LibraryFile, filter: LibraryFilter): boolean {
  const needle = filter.query.trim().toLowerCase()
  return file.folderId === filter.folderId
    && (filter.kind === 'all' || libraryKind(file) === filter.kind)
    && (!needle || file.name.toLowerCase().includes(needle))
}

interface LibraryFolder extends FilePickerFolder {
  localized: boolean
}

export interface FilePickerMock {
  files: LibraryFile[]
  next: number
  urls: Set<string>
  pendingUploads: Map<FilePickerId, FilePickerId | null>
  hasFolder: (id: FilePickerId | null) => boolean
  getFolders: () => readonly LibraryFolder[]
  subscribe: (listener: () => void) => () => void
  createFolder: (parentId: FilePickerId | null, name: string) => LibraryFolder
  renameFolder: (id: FilePickerId | null, name: string) => void
  removeFolder: (id: FilePickerId | null) => void
  dispose: () => void
}

const folderNameSlashes = /[\\/]/

export function createFilePickerMock(): FilePickerMock {
  const urls = new Set<string>()
  const files = LIBRARY_SEED.map(file => ({ ...file }))
  const pendingUploads = new Map<FilePickerId, FilePickerId | null>()
  const listeners = new Set<() => void>()
  let folders: LibraryFolder[] = LIBRARY_FOLDERS.map(folder => ({ ...folder, localized: true }))
  let nextFolder = 1
  const hasFolder = (id: FilePickerId | null): boolean => id === null || folders.some(folder => folder.id === id)
  const requireFolder = (id: FilePickerId | null): LibraryFolder => {
    if (id === null)
      throw new Error('The library root cannot be renamed or deleted.')
    const folder = folders.find(item => item.id === id)
    if (!folder)
      throw new Error('This folder no longer exists.')
    return folder
  }
  const validateName = (parentId: FilePickerId | null, input: string, exceptId?: FilePickerId): string => {
    const name = input.trim()
    if (!name || name === '.' || name === '..' || folderNameSlashes.test(name))
      throw new Error('Enter a valid folder name without slashes.')
    if (folders.some(folder => (folder.parentId ?? null) === parentId && folder.id !== exceptId && folder.name.toLowerCase() === name.toLowerCase()))
      throw new Error('A folder with this name already exists here.')
    return name
  }
  const updateFolders = (next: LibraryFolder[]): void => {
    folders = next
    listeners.forEach(listener => listener())
  }
  return {
    files,
    next: 200,
    urls,
    pendingUploads,
    hasFolder,
    getFolders: (): readonly LibraryFolder[] => folders,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    createFolder: (parentId: FilePickerId | null, input: string): LibraryFolder => {
      if (!hasFolder(parentId))
        throw new Error('This folder no longer exists.')
      const name = validateName(parentId, input)
      const folder = { id: `library-folder-${nextFolder++}`, parentId, name, localized: false }
      updateFolders([...folders, folder])
      return folder
    },
    renameFolder: (id: FilePickerId | null, input: string): void => {
      const folder = requireFolder(id)
      const name = validateName(folder.parentId ?? null, input, folder.id)
      updateFolders(folders.map(item => item.id === id ? { ...item, name, localized: false } : item))
    },
    removeFolder: (id: FilePickerId | null): void => {
      const folder = requireFolder(id)
      if (folders.some(item => item.parentId === folder.id) || files.some(file => file.folderId === folder.id) || [...pendingUploads.values()].includes(folder.id))
        throw new Error('This folder is not empty. Remove its files and subfolders first.')
      updateFolders(folders.filter(item => item.id !== folder.id))
    },
    dispose: () => {
      urls.forEach(url => URL.revokeObjectURL(url))
      urls.clear()
      pendingUploads.clear()
      listeners.clear()
    },
  }
}
