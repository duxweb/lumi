import type { OutlineIconComponent, OutlineIconProps } from '@duxweb/lumi-ui'
import type { IconSvgElement } from '@hugeicons/react'
import {
  ActivityIcon,
  ArrowUpStemIcon as ArrowUpIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  createOutlineIcon,
  DownloadIcon,
  EyeIcon,
  FileIcon,
  ImageIcon,
  InboxIcon,
  InfoIcon,
  ListIcon,
  PrinterIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TruckIcon,
  UndoIcon,
  UploadIcon,
  XIcon,
} from '@duxweb/lumi-ui'
import {
  AddSquareIcon as AddSquareData,
  AtIcon as AtData,
  BellIcon as BellData,
  BlocksIcon as BlocksData,
  BookOpenIcon as BookOpenData,
  BoxIcon as BoxData,
  BuildingIcon as BuildingData,
  ChartBarLineIcon as ChartBarData,
  ChartLineIcon as ChartLineData,
  PieChartIcon as ChartPieData,
  CheckListIcon as CheckListData,
  UnfoldMoreIcon as ChevronsUpDownData,
  CircleDotIcon as CircleDotData,
  Task01Icon as ClipboardListData,
  CloudDownloadIcon as CloudDownloadData,
  CloudOffIcon as CloudOffData,
  CreditCardIcon as CreditCardData,
  DatabaseIcon as DatabaseData,
  EllipsisIcon as EllipsisData,
  ViewOffSlashIcon as EyeOffData,
  FileQuestionMarkIcon as FileQuestionData,
  FilesIcon as FilesData,
  FileTextIcon as FileTextData,
  FolderIcon as FolderData,
  FolderKanbanIcon as FolderKanbanData,
  GaugeIcon as GaugeData,
  GlobeIcon as GlobeData,
  Home01Icon as HouseData,
  KeyRoundIcon as KeyRoundData,
  InternetIcon as LanguagesData,
  LayersIcon as LayersData,
  DashboardSquare01Icon as LayoutDashboardData,
  LayoutGridIcon as LayoutGridData,
  LayoutListIcon as LayoutListData,
  LayoutThreeColumnIcon as LayoutThreeColumnData,
  LockIcon as LockData,
  LogOutIcon as LogOutData,
  MailIcon as MailData,
  MapPinIcon as MapPinData,
  MenuIcon as MenuData,
  MessageSquareIcon as MessageSquareData,
  MonitorIcon as MonitorData,
  MoonIcon as MoonData,
  NewsIcon as NewsData,
  PackageIcon as PackageData,
  PanelLeftCloseIcon as PanelLeftCloseData,
  PanelLeftOpenIcon as PanelLeftOpenData,
  PanelRightIcon as PanelRightData,
  PanelsTopLeftIcon as PanelsTopLeftData,
  PauseIcon as PauseData,
  PenLineIcon as PenLineData,
  PlayIcon as PlayData,
  PlugIcon as PlugData,
  PlusSignIcon as PlusData,
  Invoice01Icon as ReceiptData,
  SettingsIcon as SettingsData,
  ShieldIcon as ShieldData,
  ShieldXIcon as ShieldXData,
  ShoppingCart02Icon as ShoppingCartData,
  SquarePenIcon as SquarePenData,
  SquareStackIcon as SquareStackData,
  ShoppingBag01Icon as StoreData,
  SunIcon as SunData,
  GridTableIcon as TableData,
  TagIcon as TagData,
  TextFontIcon as TextFontData,
  Tick02Icon as TickData,
  TicketIcon as TicketData,
  TrendingUpIcon as TrendingUpData,
  TriangleAlertIcon as TriangleAlertData,
  UserIcon as UserData,
  UsersIcon as UsersData,
  WalletIcon as WalletData,
  WorkflowIcon as WorkflowData,
  WrenchIcon as WrenchData,
  CancelCircleIcon as XCircleData,
  ZapIcon as ZapData,
} from '@hugeicons/core-free-icons'

export type { OutlineIconComponent, OutlineIconProps }

export {
  ActivityIcon,
  ArrowUpIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  EyeIcon,
  FileIcon,
  ImageIcon,
  InboxIcon,
  InfoIcon,
  ListIcon,
  PrinterIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TruckIcon,
  UndoIcon,
  UploadIcon,
  XIcon,
}

function outlineIcon(icon: IconSvgElement, name: string): OutlineIconComponent {
  return createOutlineIcon(icon, name)
}

export const AddSquareIcon = outlineIcon(AddSquareData, 'AddSquareIcon')
export const BellIcon = outlineIcon(BellData, 'BellIcon')
export const BlocksIcon = outlineIcon(BlocksData, 'BlocksIcon')
export const BookOpenIcon = outlineIcon(BookOpenData, 'BookOpenIcon')
export const BoxIcon = outlineIcon(BoxData, 'BoxIcon')
export const BuildingIcon = outlineIcon(BuildingData, 'BuildingIcon')
export const ChartBarIcon = outlineIcon(ChartBarData, 'ChartBarIcon')
export const ChartLineIcon = outlineIcon(ChartLineData, 'ChartLineIcon')
export const ChartPieIcon = outlineIcon(ChartPieData, 'ChartPieIcon')
export const CheckListIcon = outlineIcon(CheckListData, 'CheckListIcon')
export const ChevronsUpDownIcon = outlineIcon(ChevronsUpDownData, 'ChevronsUpDownIcon')
export const CircleDotIcon = outlineIcon(CircleDotData, 'CircleDotIcon')
export const ClipboardListIcon = outlineIcon(ClipboardListData, 'ClipboardListIcon')
export const CloudDownloadIcon = outlineIcon(CloudDownloadData, 'CloudDownloadIcon')
export const CloudOffIcon = outlineIcon(CloudOffData, 'CloudOffIcon')
export const CreditCardIcon = outlineIcon(CreditCardData, 'CreditCardIcon')
export const DatabaseIcon = outlineIcon(DatabaseData, 'DatabaseIcon')
export const EllipsisIcon = outlineIcon(EllipsisData, 'EllipsisIcon')
export const FileQuestionIcon = outlineIcon(FileQuestionData, 'FileQuestionIcon')
export const FileTextIcon = outlineIcon(FileTextData, 'FileTextIcon')
export const FilesIcon = outlineIcon(FilesData, 'FilesIcon')
export const FolderIcon = outlineIcon(FolderData, 'FolderIcon')
export const FolderKanbanIcon = outlineIcon(FolderKanbanData, 'FolderKanbanIcon')
export const GaugeIcon = outlineIcon(GaugeData, 'GaugeIcon')
export const PauseIcon = outlineIcon(PauseData, 'PauseIcon')
export const PlayIcon = outlineIcon(PlayData, 'PlayIcon')
export const GlobeIcon = outlineIcon(GlobeData, 'GlobeIcon')
export const HouseIcon = outlineIcon(HouseData, 'HouseIcon')
export const KeyRoundIcon = outlineIcon(KeyRoundData, 'KeyRoundIcon')
export const LanguagesIcon = outlineIcon(LanguagesData, 'LanguagesIcon')
export const LayersIcon = outlineIcon(LayersData, 'LayersIcon')
export const LayoutDashboardIcon = outlineIcon(LayoutDashboardData, 'LayoutDashboardIcon')
export const LayoutGridIcon = outlineIcon(LayoutGridData, 'LayoutGridIcon')
export const LayoutListIcon = outlineIcon(LayoutListData, 'LayoutListIcon')
export const LayoutThreeColumnIcon = outlineIcon(LayoutThreeColumnData, 'LayoutThreeColumnIcon')
export const LockIcon = outlineIcon(LockData, 'LockIcon')
export const LogOutIcon = outlineIcon(LogOutData, 'LogOutIcon')
export const MailIcon = outlineIcon(MailData, 'MailIcon')
export const MapPinIcon = outlineIcon(MapPinData, 'MapPinIcon')
export const MenuIcon = outlineIcon(MenuData, 'MenuIcon')
export const MessageSquareIcon = outlineIcon(MessageSquareData, 'MessageSquareIcon')
export const MonitorIcon = outlineIcon(MonitorData, 'MonitorIcon')
export const MoonIcon = outlineIcon(MoonData, 'MoonIcon')
export const NewsIcon = outlineIcon(NewsData, 'NewsIcon')
export const PackageIcon = outlineIcon(PackageData, 'PackageIcon')
export const PanelLeftCloseIcon = outlineIcon(PanelLeftCloseData, 'PanelLeftCloseIcon')
export const PanelLeftOpenIcon = outlineIcon(PanelLeftOpenData, 'PanelLeftOpenIcon')
export const PanelRightIcon = outlineIcon(PanelRightData, 'PanelRightIcon')
export const PanelsTopLeftIcon = outlineIcon(PanelsTopLeftData, 'PanelsTopLeftIcon')
export const PenLineIcon = outlineIcon(PenLineData, 'PenLineIcon')
export const PlugIcon = outlineIcon(PlugData, 'PlugIcon')
export const SettingsIcon = outlineIcon(SettingsData, 'SettingsIcon')
export const ShieldIcon = outlineIcon(ShieldData, 'ShieldIcon')
export const ShieldXIcon = outlineIcon(ShieldXData, 'ShieldXIcon')
export const ShoppingCartIcon = outlineIcon(ShoppingCartData, 'ShoppingCartIcon')
export const SquarePenIcon = outlineIcon(SquarePenData, 'SquarePenIcon')
export const SquareStackIcon = outlineIcon(SquareStackData, 'SquareStackIcon')
export const StoreIcon = outlineIcon(StoreData, 'StoreIcon')
export const SunIcon = outlineIcon(SunData, 'SunIcon')
export const TagIcon = outlineIcon(TagData, 'TagIcon')
export const TableIcon = outlineIcon(TableData, 'TableIcon')
export const TextFontIcon = outlineIcon(TextFontData, 'TextFontIcon')
export const TicketIcon = outlineIcon(TicketData, 'TicketIcon')
export const TrendingUpIcon = outlineIcon(TrendingUpData, 'TrendingUpIcon')
export const TriangleAlertIcon = outlineIcon(TriangleAlertData, 'TriangleAlertIcon')
export const UserIcon = outlineIcon(UserData, 'UserIcon')
export const UsersIcon = outlineIcon(UsersData, 'UsersIcon')
export const WalletIcon = outlineIcon(WalletData, 'WalletIcon')
export const WorkflowIcon = outlineIcon(WorkflowData, 'WorkflowIcon')
export const WrenchIcon = outlineIcon(WrenchData, 'WrenchIcon')
export const XCircleIcon = outlineIcon(XCircleData, 'XCircleIcon')
export const ZapIcon = outlineIcon(ZapData, 'ZapIcon')
export const ReceiptIcon = outlineIcon(ReceiptData, 'ReceiptIcon')
export const PlusIcon = outlineIcon(PlusData, 'PlusIcon')
export const AtIcon = outlineIcon(AtData, 'AtIcon')
export const EyeOffIcon = outlineIcon(EyeOffData, 'EyeOffIcon')
export const TickIcon = outlineIcon(TickData, 'TickIcon')
