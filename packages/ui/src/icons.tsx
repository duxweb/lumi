import type { HugeiconsIconProps, IconSvgElement } from '@hugeicons/react'
import type { ForwardRefExoticComponent, ReactElement, RefAttributes } from 'react'
import {
  Activity01Icon as ActivityData,
  Add01Icon as AddData,
  AlertCircleIcon as AlertCircleData,
  Analytics01Icon as AnalyticsData,
  ArrowDownIcon as ArrowDownData,
  ArrowDown02Icon as ArrowDownStemData,
  ArrowDownToLineIcon as ArrowDownToLineData,
  ArrowUpIcon as ArrowUpData,
  ArrowUpDownIcon as ArrowUpDownData,
  ArrowUp02Icon as ArrowUpStemData,
  BoldIcon as BoldData,
  BubbleChatIcon as BubbleChatData,
  CalendarIcon as CalendarData,
  Cancel01Icon as Cancel01Data,
  CheckmarkCircle02Icon as CheckCircleData,
  CheckIcon as CheckData,
  ChevronDownIcon as ChevronDownData,
  ChevronLeftIcon as ChevronLeftData,
  ChevronRightIcon as ChevronRightData,
  ChevronUpIcon as ChevronUpData,
  Clock01Icon as ClockData,
  CloudUploadIcon as CloudUploadData,
  Copy01Icon as CopyData,
  CornerDownRightIcon as CornerDownRightData,
  Download01Icon as DownloadData,
  DragDropVerticalIcon as DragHandleData,
  EyeIcon as EyeData,
  ColorPickerIcon as EyedropperData,
  EyeOffIcon as EyeOffData,
  File02Icon as File02Data,
  File01Icon as FileData,
  FilterIcon as FilterData,
  Folder01Icon as Folder01Data,
  FolderLibraryIcon as FolderLibraryData,
  FolderOpenIcon as FolderOpenData,
  Globe02Icon as Globe02Data,
  Heading02Icon as Heading2Data,
  HelpCircleIcon as HelpCircleData,
  Image01Icon as ImageData,
  ImageNotFound01Icon as ImageOffData,
  InboxIcon as InboxData,
  InfoIcon as InfoData,
  ItalicIcon as ItalicData,
  LinkIcon as LinkData,
  ListIcon as ListData,
  Loading03Icon as Loader2Data,
  MoreHorizontalIcon as MoreHorizontalData,
  MoreVerticalIcon as MoreVerticalData,
  PauseIcon as PauseData,
  PencilEdit01Icon as PencilData,
  PlayIcon as PlayData,
  PrinterIcon as PrinterData,
  RefreshIcon as RefreshData,
  Search01Icon as SearchData,
  SearchRemoveIcon as SearchRemoveData,
  SlidersHorizontalIcon as SlidersHorizontalData,
  SparklesIcon as SparklesData,
  StarIcon as StarData,
  TranslateIcon as TranslateData,
  Delete02Icon as TrashData,
  DeliveryTruck01Icon as TruckData,
  ArrowTurnBackwardIcon as UndoData,
  UploadIcon as UploadData,
  Alert02Icon as WarningData,
  XIcon as XData,
  SearchAddIcon as ZoomInData,
  SearchMinusIcon as ZoomOutData,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { forwardRef, useEffect, useState } from 'react'
import { iconBucketOf, loadIconBucket, loadIconIndex } from './icon-packs/index.js'

export type OutlineIconProps = Omit<HugeiconsIconProps, 'altIcon' | 'icon' | 'strokeWidth'>
export type OutlineIconComponent = ForwardRefExoticComponent<OutlineIconProps & RefAttributes<SVGSVGElement>>

/** Wraps a HugeIcons SVG data array in a stroke-normalized Lumi icon component. */
export function createOutlineIcon(icon: IconSvgElement, name?: string): OutlineIconComponent {
  const Component = forwardRef<SVGSVGElement, OutlineIconProps>((props, ref) => (
    <HugeiconsIcon
      {...props}
      ref={ref}
      data-lumi-icon="hugeicons"
      {...(name ? { 'data-lumi-icon-name': name } : undefined)}
      icon={icon}
      strokeWidth={1.5}
    />
  ))
  if (name)
    Component.displayName = name
  return Component
}

/** Activity pulse outline icon. */
export const ActivityIcon = createOutlineIcon(ActivityData, 'ActivityIcon')
export const AlertCircleIcon = createOutlineIcon(AlertCircleData, 'AlertCircleIcon')
export const AddIcon = createOutlineIcon(AddData, 'AddIcon')
export const AnalyticsIcon = createOutlineIcon(AnalyticsData, 'AnalyticsIcon')
export const ArrowDownIcon = createOutlineIcon(ArrowDownData, 'ArrowDownIcon')
export const ArrowDownToLineIcon = createOutlineIcon(ArrowDownToLineData, 'ArrowDownToLineIcon')
export const ArrowUpDownIcon = createOutlineIcon(ArrowUpDownData, 'ArrowUpDownIcon')
export const ArrowUpIcon = createOutlineIcon(ArrowUpData, 'ArrowUpIcon')
/** Arrows with a stem, for send and jump buttons where a chevron would read as fold. */
export const ArrowUpStemIcon = createOutlineIcon(ArrowUpStemData, 'ArrowUpStemIcon')
export const ArrowDownStemIcon = createOutlineIcon(ArrowDownStemData, 'ArrowDownStemIcon')
export const BoldIcon = createOutlineIcon(BoldData, 'BoldIcon')
export const BubbleChatIcon = createOutlineIcon(BubbleChatData, 'BubbleChatIcon')
/** Calendar outline icon. */
export const CalendarIcon = createOutlineIcon(CalendarData, 'CalendarIcon')
export const Cancel01Icon = createOutlineIcon(Cancel01Data, 'Cancel01Icon')
/** Circle checkmark outline icon. */
export const CheckCircleIcon = createOutlineIcon(CheckCircleData, 'CheckCircleIcon')
/** Checkmark outline icon. */
export const CheckIcon = createOutlineIcon(CheckData, 'CheckIcon')
/** Downward chevron outline icon. */
export const ChevronDownIcon = createOutlineIcon(ChevronDownData, 'ChevronDownIcon')
export const ChevronLeftIcon = createOutlineIcon(ChevronLeftData, 'ChevronLeftIcon')
/** Rightward chevron outline icon. */
export const ChevronRightIcon = createOutlineIcon(ChevronRightData, 'ChevronRightIcon')
/** Clock outline icon. */
export const ClockIcon = createOutlineIcon(ClockData, 'ClockIcon')
export const CloudUploadIcon = createOutlineIcon(CloudUploadData, 'CloudUploadIcon')
export const CopyIcon = createOutlineIcon(CopyData, 'CopyIcon')
export const CornerDownRightIcon = createOutlineIcon(CornerDownRightData, 'CornerDownRightIcon')
export const DragHandleIcon = createOutlineIcon(DragHandleData, 'DragHandleIcon')
export const EyedropperIcon = createOutlineIcon(EyedropperData, 'EyedropperIcon')
/** Document file outline icon. */
export const FileIcon = createOutlineIcon(FileData, 'FileIcon')
export const File02Icon = createOutlineIcon(File02Data, 'File02Icon')
export const Folder01Icon = createOutlineIcon(Folder01Data, 'Folder01Icon')
export const FolderLibraryIcon = createOutlineIcon(FolderLibraryData, 'FolderLibraryIcon')
export const FolderOpenIcon = createOutlineIcon(FolderOpenData, 'FolderOpenIcon')
export const Globe02Icon = createOutlineIcon(Globe02Data, 'Globe02Icon')
export const TranslateIcon = createOutlineIcon(TranslateData, 'TranslateIcon')
export const TrashIcon = createOutlineIcon(TrashData, 'TrashIcon')
/** Eye preview outline icon. */
export const EyeIcon = createOutlineIcon(EyeData, 'EyeIcon')
/** Eye-off hide outline icon. */
export const EyeOffIcon = createOutlineIcon(EyeOffData, 'EyeOffIcon')
export const FilterIcon = createOutlineIcon(FilterData, 'FilterIcon')
export const ChevronUpIcon = createOutlineIcon(ChevronUpData, 'ChevronUpIcon')
export const Heading2Icon = createOutlineIcon(Heading2Data, 'Heading2Icon')
/** Image outline icon. */
export const ImageIcon = createOutlineIcon(ImageData, 'ImageIcon')
/** Inbox tray outline icon. */
export const InboxIcon = createOutlineIcon(InboxData, 'InboxIcon')
/** Info circle outline icon. */
export const InfoIcon = createOutlineIcon(InfoData, 'InfoIcon')
export const ItalicIcon = createOutlineIcon(ItalicData, 'ItalicIcon')
export const LinkIcon = createOutlineIcon(LinkData, 'LinkIcon')
/** Bullet list outline icon. */
export const ListIcon = createOutlineIcon(ListData, 'ListIcon')
export const Loader2Icon = createOutlineIcon(Loader2Data, 'Loader2Icon')
export const MoreHorizontalIcon = createOutlineIcon(MoreHorizontalData, 'MoreHorizontalIcon')
export const MoreVerticalIcon = createOutlineIcon(MoreVerticalData, 'MoreVerticalIcon')
export const PencilIcon = createOutlineIcon(PencilData, 'PencilIcon')
export const RefreshIcon = createOutlineIcon(RefreshData, 'RefreshIcon')
/** Search magnifier outline icon. */
export const SearchIcon = createOutlineIcon(SearchData, 'SearchIcon')
export const SearchRemoveIcon = createOutlineIcon(SearchRemoveData, 'SearchRemoveIcon')
/** Horizontal sliders filter outline icon. */
export const SlidersHorizontalIcon = createOutlineIcon(SlidersHorizontalData, 'SlidersHorizontalIcon')
/** Upload outline icon. */
export const UploadIcon = createOutlineIcon(UploadData, 'UploadIcon')
/** Close cross outline icon. */
export const XIcon = createOutlineIcon(XData, 'XIcon')
/** Download outline icon. */
export const DownloadIcon = createOutlineIcon(DownloadData, 'DownloadIcon')
/** Printer outline icon. */
export const PrinterIcon = createOutlineIcon(PrinterData, 'PrinterIcon')
/** Sparkles AI outline icon. */
export const SparklesIcon = createOutlineIcon(SparklesData, 'SparklesIcon')
export const StarIcon = createOutlineIcon(StarData, 'StarIcon')
/** Delivery truck outline icon. */
export const TruckIcon = createOutlineIcon(TruckData, 'TruckIcon')
/** Undo turn-back outline icon. */
export const UndoIcon = createOutlineIcon(UndoData, 'UndoIcon')
export const WarningIcon = createOutlineIcon(WarningData, 'WarningIcon')
export const HelpCircleIcon = createOutlineIcon(HelpCircleData, 'HelpCircleIcon')
export const ImageOffIcon = createOutlineIcon(ImageOffData, 'ImageOffIcon')
export const PauseIcon = createOutlineIcon(PauseData, 'PauseIcon')
export const PlayIcon = createOutlineIcon(PlayData, 'PlayIcon')
export const ZoomInIcon = createOutlineIcon(ZoomInData, 'ZoomInIcon')
export const ZoomOutIcon = createOutlineIcon(ZoomOutData, 'ZoomOutIcon')

const ICON_PREFIX_RE = /^(?:i-)?hugeicons[-:]/
/** The finite set of names a Button or table action can ask for by string. */
const ICONS: Record<string, OutlineIconComponent> = {
  'add': AddIcon,
  'arrow-down': ArrowDownStemIcon,
  'arrow-down-to-line': ArrowDownToLineIcon,
  'arrow-up': ArrowUpStemIcon,
  'bubble-chat': BubbleChatIcon,
  'cancel-01': Cancel01Icon,
  'check': CheckIcon,
  'chevron-left': ChevronLeftIcon,
  'chevron-right': ChevronRightIcon,
  'clock': ClockIcon,
  'close': XIcon,
  'delete-02': TrashIcon,
  'download': DownloadIcon,
  'drag-drop-vertical': DragHandleIcon,
  'edit': PencilIcon,
  'eye': EyeIcon,
  'file': FileIcon,
  'file-02': File02Icon,
  'filter': FilterIcon,
  'folder-01': Folder01Icon,
  'folder-library': FolderLibraryIcon,
  'folder-open': FolderOpenIcon,
  'globe-02': Globe02Icon,
  'inbox': InboxIcon,
  'info': InfoIcon,
  'more-horizontal': MoreHorizontalIcon,
  'more-vertical': MoreVerticalIcon,
  'pencil': PencilIcon,
  'play': PlayIcon,
  'plus': AddIcon,
  'printer': PrinterIcon,
  'refresh': RefreshIcon,
  'refresh-cw': RefreshIcon,
  'rotate-ccw': UndoIcon,
  'search': SearchIcon,
  'search-remove': SearchRemoveIcon,
  'sliders': SlidersHorizontalIcon,
  'sliders-horizontal': SlidersHorizontalIcon,
  'sparkles': SparklesIcon,
  'star': StarIcon,
  'translate': TranslateIcon,
  'truck': TruckIcon,
  'undo': UndoIcon,
  'upload': UploadIcon,
  'x': XIcon,
}

export function resolveOutlineIcon(name?: string): OutlineIconComponent | undefined {
  if (!name)
    return undefined
  const key = name.replace(ICON_PREFIX_RE, '')
  // Names arrive from JSON, so `constructor` and friends must not resolve.
  return Object.hasOwn(ICONS, key) ? ICONS[key] : undefined
}

/* -------------------------------------------------------------------------- */
/* Any HugeIcons name, loaded on first use                                     */
/* -------------------------------------------------------------------------- */

type IconModule = Record<string, unknown>
type IconIndexModule = { ICON_EXPORT_NAMES: readonly string[], ICON_EXPORT_SET: ReadonlySet<string> }
const ICON_NAME_PART_RE = /[-_\s]+/
const EXPORT_NAME_RE = /^[A-Z][A-Za-z0-9]*Icon$/
let pendingIndex: Promise<IconIndexModule> | undefined
let loadedIndex: IconIndexModule | undefined
const pendingBuckets = new Map<number, Promise<IconModule>>()
const loadedBuckets = new Map<number, IconModule>()
const lazyIcons = new Map<string, OutlineIconComponent | null>()

function ensureIconIndex(): Promise<IconIndexModule> {
  if (!pendingIndex) {
    const pending = loadIconIndex().then((mod) => {
      loadedIndex = mod
      return mod
    })
    pendingIndex = pending
    pending.catch(() => {
      if (pendingIndex === pending)
        pendingIndex = undefined
    })
  }
  return pendingIndex
}

function ensureIconBucket(bucket: number): Promise<IconModule> {
  const existing = pendingBuckets.get(bucket)
  if (existing)
    return existing
  const pending = loadIconBucket(bucket).then((mod) => {
    loadedBuckets.set(bucket, mod)
    return mod
  })
  pendingBuckets.set(bucket, pending)
  pending.catch(() => {
    if (pendingBuckets.get(bucket) === pending)
      pendingBuckets.delete(bucket)
  })
  return pending
}

function resolveFromIndex(exportName: string, exportSet: ReadonlySet<string>): string | undefined {
  if (exportSet.has(exportName))
    return exportName
  if (exportName.endsWith('01Icon')) {
    const stripped = `${exportName.slice(0, -'01Icon'.length)}Icon`
    if (exportSet.has(stripped))
      return stripped
  }
  else if (exportName.endsWith('Icon')) {
    const with01 = `${exportName.slice(0, -'Icon'.length)}01Icon`
    if (exportSet.has(with01))
      return with01
  }
  return undefined
}

/** `delivery-truck-01` → `DeliveryTruck01Icon`; `DeliveryTruck01Icon` passes through. */
export function hugeiconsExportName(name: string): string {
  const key = name.replace(ICON_PREFIX_RE, '')
  if (EXPORT_NAME_RE.test(key))
    return key
  return `${key.split(ICON_NAME_PART_RE).filter(Boolean).map(part => part[0]!.toUpperCase() + part.slice(1)).join('')}Icon`
}

/**
 * Resolves any HugeIcons free icon by name across all 6,704 icons.
 * Common icons are bundled inline; any other name resolves against the lightweight
 * name index (with automatic `-01` suffix fallback) and lazily loads only its single
 * 1/64 bucket chunk (~21 KB gzipped).
 */
export async function loadOutlineIcon(name?: string): Promise<OutlineIconComponent | undefined> {
  if (!name)
    return undefined
  const known = resolveOutlineIcon(name)
  if (known)
    return known
  const exportName = hugeiconsExportName(name)
  if (lazyIcons.has(exportName))
    return lazyIcons.get(exportName) ?? undefined
  let index: IconIndexModule
  try {
    index = await ensureIconIndex()
  }
  catch {
    return undefined
  }
  const resolved = resolveFromIndex(exportName, index.ICON_EXPORT_SET)
  if (!resolved) {
    lazyIcons.set(exportName, null)
    return undefined
  }
  if (lazyIcons.has(resolved)) {
    const cached = lazyIcons.get(resolved) ?? null
    lazyIcons.set(exportName, cached)
    return cached ?? undefined
  }
  let bucketMod: IconModule
  try {
    bucketMod = await ensureIconBucket(iconBucketOf(resolved))
  }
  catch {
    return undefined
  }
  const data = Object.hasOwn(bucketMod, resolved) ? bucketMod[resolved] : undefined
  const icon = Array.isArray(data) ? createOutlineIcon(data as IconSvgElement) : null
  lazyIcons.set(resolved, icon)
  lazyIcons.set(exportName, icon)
  return icon ?? undefined
}

let iconNames: Promise<string[]> | undefined
const PASCAL_BOUNDARY_RE = /(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=\d)/

/** `DeliveryTruck01Icon` → `delivery-truck-01`, kept as the export name when the short form would not resolve back to it. */
function iconNameOf(exportName: string): string {
  const name = exportName.slice(0, -'Icon'.length).split(PASCAL_BOUNDARY_RE).join('-').toLowerCase()
  return hugeiconsExportName(name) === exportName ? name : exportName
}

/** Every HugeIcons free icon name (all 6,704), derived from the lightweight index without fetching icon SVG chunks. */
export function loadOutlineIconNames(): Promise<string[]> {
  if (!iconNames) {
    const pending = ensureIconIndex().then(
      index => [...new Set(index.ICON_EXPORT_NAMES.map(iconNameOf))],
      () => {
        if (iconNames === pending)
          iconNames = undefined
        return []
      },
    )
    iconNames = pending
  }
  return iconNames
}

/** Resolves a name synchronously once its bucket is loaded; before that only bundled and cached names resolve. */
export function peekOutlineIcon(name?: string): OutlineIconComponent | undefined {
  if (!name)
    return undefined
  const known = resolveOutlineIcon(name)
  if (known)
    return known
  const exportName = hugeiconsExportName(name)
  if (lazyIcons.has(exportName))
    return lazyIcons.get(exportName) ?? undefined
  if (!loadedIndex)
    return undefined
  const resolved = resolveFromIndex(exportName, loadedIndex.ICON_EXPORT_SET)
  if (!resolved)
    return undefined
  if (lazyIcons.has(resolved)) {
    const cached = lazyIcons.get(resolved) ?? null
    lazyIcons.set(exportName, cached)
    return cached ?? undefined
  }
  const bucketMod = loadedBuckets.get(iconBucketOf(resolved))
  if (!bucketMod)
    return undefined
  const data = Object.hasOwn(bucketMod, resolved) ? bucketMod[resolved] : undefined
  const icon = Array.isArray(data) ? createOutlineIcon(data as IconSvgElement) : null
  lazyIcons.set(resolved, icon)
  lazyIcons.set(exportName, icon)
  return icon ?? undefined
}

/** Sync for bundled names; other names resolve after their first load. */
export function useOutlineIcon(name?: string): OutlineIconComponent | undefined {
  const known = resolveOutlineIcon(name)
  const cached = name && !known ? lazyIcons.get(hugeiconsExportName(name)) ?? undefined : undefined
  const [loaded, setLoaded] = useState<{ name: string, icon?: OutlineIconComponent }>()
  useEffect(() => {
    if (!name || known || cached)
      return
    let active = true
    void loadOutlineIcon(name).then((icon) => {
      if (active)
        setLoaded({ name, icon })
    })
    return () => {
      active = false
    }
  }, [name, known, cached])
  return known ?? cached ?? (loaded && loaded.name === name ? loaded.icon : undefined)
}

export interface LumiIconProps extends OutlineIconProps {
  /** A bundled Lumi name (`search`) or any HugeIcons name (`delivery-truck-01`). */
  name?: string
  /** Accessible name; without it the icon is decorative. */
  label?: string
  /** Rendered when the name is empty or unknown. */
  fallback?: ReactElement | null
}

/** Renders an icon by name; unknown names render `fallback` (nothing by default). */
export function LumiIcon({ name, label, fallback = null, ...props }: LumiIconProps): ReactElement | null {
  const Icon = useOutlineIcon(name)
  if (!Icon)
    return fallback
  return label
    ? <Icon {...props} role="img" aria-label={label} />
    : <Icon aria-hidden focusable="false" {...props} />
}
