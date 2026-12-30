import type { I18nProvider, I18nTranslations, LumiContext } from '@duxweb/lumi/catalog'
import type { AdminManifest, AdminMenuEntry, AdminRoute, TextValue } from './config.js'
import { extendI18nProvider, normalizeResource } from '@duxweb/lumi/catalog'

const ABSOLUTE_URL_RE = /^(?:[a-z]+:)?\/\//i
const LEADING_SLASH_RE = /^\//
const TRAILING_SLASH_RE = /\/$/

function createAdminTranslations(): I18nTranslations {
  const messages: Record<string, [string, string]> = {
    'lumi.admin.title': ['Lumi Admin', 'Lumi 管理后台'],
    'lumi.admin.console': ['Console', '控制台'],
    'lumi.admin.dashboard': ['Dashboard', '仪表盘'],
    'lumi.admin.workspace': ['Workspace', '工作台'],
    'lumi.admin.search': ['Search navigation...', '搜索导航…'],
    'lumi.admin.noSearchResults': ['No matching navigation items', '没有匹配的导航项'],
    'lumi.admin.user': ['User', '用户'],
    'lumi.admin.logout': ['Logout', '退出登录'],
    'lumi.admin.navigation': ['Navigation', '导航'],
    'lumi.admin.openNavigation': ['Open navigation', '打开导航'],
    'lumi.admin.closeNavigation': ['Close navigation', '关闭导航'],
    'lumi.admin.closeTab': ['Close {label}', '关闭{label}'],
    'lumi.admin.tab.lock': ['Lock tab', '锁定标签'],
    'lumi.admin.tab.unlock': ['Unlock tab', '解锁标签'],
    'lumi.admin.tab.close': ['Close tab', '关闭标签'],
    'lumi.admin.tab.left': ['Close tabs to the left', '关闭左侧标签'],
    'lumi.admin.tab.right': ['Close tabs to the right', '关闭右侧标签'],
    'lumi.admin.tab.others': ['Close other tabs', '关闭其他标签'],
    'lumi.admin.expandSidebar': ['Expand sidebar', '展开侧边栏'],
    'lumi.admin.collapseSidebar': ['Collapse sidebar', '收起侧边栏'],
    'lumi.admin.toggleTheme': ['Toggle theme', '切换主题'],
    'lumi.admin.notFound': ['Page not found', '页面不存在'],
    'lumi.admin.include.noHost': ['Include needs an Admin to load pages', 'Include 需要在 Admin 里才能加载页面'],
    'lumi.admin.include.cycle': ['Include loop: {path}', 'Include 循环引用：{path}'],
    'lumi.admin.include.depth': ['Includes nest deeper than {max}', 'Include 嵌套超过 {max} 层'],
    'lumi.login.subtitle': ['Sign in to manage your workspace', '登录管理后台'],
    'lumi.login.username': ['Username', '用户名'],
    'lumi.login.password': ['Password', '密码'],
    'lumi.login.submit': ['Sign in', '登录'],
    'lumi.login.submitting': ['Signing in', '登录中'],
    'lumi.login.failed': ['Sign-in failed', '登录失败'],
    'lumi.login.hero': ['Build and run schema-driven admin apps', '高效驱动企业级中后台'],
    'lumi.admin.account': ['Account', '账号'],
    'lumi.admin.profile': ['Profile', '个人资料'],
    'lumi.admin.assistant': ['Assistant', '助手'],
    'lumi.admin.authError': ['Session unavailable', '会话不可用'],
    'lumi.admin.checkingAccess': ['Checking page access', '正在检查页面权限'],
    'lumi.admin.hideAssistant': ['Hide assistant', '隐藏助手'],
    'lumi.admin.language': ['Language', '语言'],
    'lumi.admin.loadFailed': ['Failed to load Admin', '管理后台加载失败'],
    'lumi.admin.loading': ['Loading Admin', '正在加载管理后台'],
    'lumi.admin.modules': ['Modules', '模块'],
    'lumi.admin.openTabsMenu': ['Open pages menu', '打开页面菜单'],
    'lumi.admin.permissionNext': ['Ask an administrator for access or choose another page', '请联系管理员开通权限，或选择其他页面'],
    'lumi.admin.permissionReason': ['No access to this page', '无权访问此页面'],
    'lumi.admin.permissionRequired': ['Permission required', '需要权限'],
    'lumi.admin.showAssistant': ['Show assistant', '显示助手'],
    'lumi.admin.tabs': ['Open pages', '已打开的页面'],
    'lumi.admin.theme': ['Theme', '主题'],
    'lumi.admin.themeLight': ['Light', '浅色'],
    'lumi.admin.themeDark': ['Dark', '深色'],
    'lumi.admin.themeSystem': ['System', '跟随系统'],
    'lumi.admin.brand': ['Brand color', '品牌色'],
    'lumi.admin.siteBrand': ['Site default', '站点默认'],
    'lumi.admin.blue': ['Blue', '蓝色'],
    'lumi.admin.violet': ['Violet', '紫色'],
    'lumi.admin.rose': ['Rose', '玫红色'],
    'lumi.admin.orange': ['Orange', '橙色'],
    'lumi.admin.green': ['Green', '绿色'],
    'lumi.admin.layout': ['Layout', '布局'],
    'lumi.admin.maxWidth': ['Max width', '最大宽度'],
    'lumi.admin.fullWidth': ['Full width', '占满宽度'],
    'lumi.admin.moduleLabels': ['Show module names', '显示功能名称'],
    'lumi.admin.tabsFollowMenu': ['Tabs follow menu', '标签跟随菜单'],
    'lumi.assistant.close': ['Close assistant', '关闭助手'],
    'lumi.assistant.conversation': ['Conversation', '对话'],
    'lumi.assistant.emptyDescription': ['Ask about this page or pick a suggestion', '询问当前页面或从建议开始'],
    'lumi.assistant.emptyTitle': ['How can I help?', '有什么可以帮你？'],
    'lumi.assistant.history': ['Conversation history', '历史对话'],
    'lumi.assistant.message': ['Message', '消息'],
    'lumi.assistant.mentionPages': ['Pages', '功能页面'],
    'lumi.assistant.new': ['New conversation', '新对话'],
    'lumi.assistant.noHistory': ['No earlier conversations', '暂无历史对话'],
    'lumi.assistant.title': ['Assistant', '助手'],
    'lumi.dashboard.metrics': ['Key metrics', '关键指标'],
    'lumi.detail.activity': ['Activity', '动态'],
    'lumi.detail.items': ['Items', '明细'],
    'lumi.detail.loadFailed': ['Could not load record', '记录加载失败'],
    'lumi.form.back': ['Back', '上一步'],
    'lumi.form.continue': ['Next', '下一步'],
    'lumi.form.dirty': ['Unsaved', '未保存'],
    'lumi.form.finish': ['Finish', '完成'],
    'lumi.form.hasErrors': ['Has errors', '存在错误'],
    'lumi.form.leaveCancel': ['Keep editing', '继续编辑'],
    'lumi.form.leaveConfirm': ['Discard and leave', '放弃并离开'],
    'lumi.form.leaveDescription': ['This page has unsaved changes. Leave the page and discard them?', '此页面有未保存的更改。确定离开并放弃这些更改吗？'],
    'lumi.form.leaveTitle': ['Discard unsaved changes?', '放弃未保存的更改？'],
    'lumi.form.metadata': ['Metadata', '元信息'],
    'lumi.form.name': ['{title} form', '{title}表单'],
    'lumi.form.reset': ['Reset', '重置'],
    'lumi.form.save': ['Save', '保存'],
    'lumi.form.saveFailed': ['Save failed', '保存失败'],
    'lumi.form.saveFailedReason': ['Changes could not be saved', '更改未能保存'],
    'lumi.form.saved': ['Changes saved', '更改已保存'],
    'lumi.form.savedToast': ['Saved', '保存成功'],
    'lumi.form.saving': ['Saving', '保存中'],
    'lumi.form.skip': ['Skip', '跳过'],
    'lumi.form.stepCount': ['Step {current} of {total}', '第 {current} 步，共 {total} 步'],
    'lumi.list.adjustFilters': ['Adjust the filters and try again', '调整筛选条件后重试'],
    'lumi.list.adjustOrCreate': ['Adjust the filters or create a record', '调整筛选条件或新建记录'],
    'lumi.list.columns': ['Columns', '列设置'],
    'lumi.list.filters': ['Filters', '筛选'],
    'lumi.export.title': ['Export', '导出'],
    'lumi.export.format': ['Format', '导出格式'],
    'lumi.export.confirm': ['Export', '导出'],
    'lumi.export.failed': ['Export failed', '导出失败'],
    'lumi.import.title': ['Batch import', '批量导入'],
    'lumi.import.dropTitle': ['Drop files here or click to browse', '拖拽文件到此处，或点击选择文件'],
    'lumi.import.dropMore': ['Drop more files or click to add', '拖拽更多文件，或点击继续添加'],
    'lumi.import.chooseFiles': ['Choose files', '选择文件'],
    'lumi.import.uploadQueue': ['Upload queue', '上传队列'],
    'lumi.import.taskQueue': ['Task queue', '任务队列'],
    'lumi.import.emptyQueue': ['Queue is empty', '队列为空'],
    'lumi.import.emptyQueueHint': ['Add items from the left panel to begin', '请在左侧添加任务后开始处理'],
    'lumi.import.noItems': ['No items queued', '尚未添加项目'],
    'lumi.import.totalCount': ['{count} total', '共 {count} 项'],
    'lumi.import.doneCount': ['{count} done', '已完成 {count}'],
    'lumi.import.failedCount': ['{count} failed', '失败 {count}'],
    'lumi.import.clearDone': ['Clear completed', '清空已完成'],
    'lumi.import.clearAll': ['Clear queue', '清空队列'],
    'lumi.import.statusQueued': ['Queued', '等待中'],
    'lumi.import.statusDone': ['Done', '已完成'],
    'lumi.import.statusFailed': ['Failed', '失败'],
    'lumi.import.canceled': ['Canceled', '已取消'],
    'lumi.import.failed': ['Failed', '处理失败'],
    'lumi.import.retry': ['Retry', '重试'],
    'lumi.import.retryFailed': ['Retry failed', '重试失败'],
    'lumi.import.stop': ['Stop', '停止'],
    'lumi.import.finish': ['Done', '完成'],
    'lumi.import.processing': ['Processing…', '正在处理…'],
    'lumi.import.start': ['Start import', '开始导入'],
    'lumi.import.optionsLocked': ['Options are locked while processing', '处理进行中已锁定参数'],
    'lumi.import.invalidType': ['Skipped {count} unsupported file(s)', '已跳过 {count} 个不支持格式的文件'],
    'lumi.import.fileTooLarge': ['Skipped {count} file(s) exceeding {limit}', '已跳过 {count} 个超过 {limit} 的文件'],
    'lumi.import.maxFilesReached': ['Maximum {limit} items per batch', '单次最多添加 {limit} 项'],
    'lumi.list.loadFailed': ['Could not load records', '记录加载失败'],
    'lumi.audit.created': ['created', '创建了'],
    'lumi.audit.updated': ['updated', '修改了'],
    'lumi.audit.deleted': ['deleted', '删除了'],
    'lumi.audit.imported': ['imported', '导入了'],
    'lumi.audit.importCount': ['{succeeded} of {total} records', '{total} 条中的 {succeeded} 条'],
    'lumi.audit.system': ['System', '系统'],
    'lumi.audit.empty': ['No changes recorded yet', '还没有变更记录'],
    'lumi.audit.loadFailed': ['Could not load the history', '变更记录加载失败'],
    'lumi.audit.label': ['Change history', '变更记录'],
    'lumi.list.noRecords': ['No matching records', '没有匹配的记录'],
    'lumi.list.noResults': ['No results', '没有结果'],
    'lumi.list.nothing': ['Nothing to show', '暂无内容'],
    'lumi.list.pagination': ['Results pagination', '结果分页'],
    'lumi.list.progressOf': ['{name} progress', '{name}进度'],
    'lumi.list.results': ['Results', '结果'],
    'lumi.list.count': ['{count} records', '共 {count} 条'],
    'lumi.admin.switchWorkspace': ['Switch workspace, current: {name}', '切换工作区，当前：{name}'],
    'lumi.list.resultsOf': ['{title} results', '{title}结果'],
    'lumi.list.savedViews': ['Saved views', '已保存的视图'],
    'lumi.list.scrollRegion': ['Scrollable data table', '可滚动的数据表格'],
    'lumi.list.totals': ['Summary totals', '汇总数据'],
    'lumi.login.brandRegion': ['About {title}', '关于{title}'],
    'lumi.login.passwordPlaceholder': ['Enter your password', '请输入密码'],
    'lumi.login.heroTitle': ['Management made simple', '让管理更简单高效'],
    'lumi.login.heroCopy': ['Data, workflows and permissions in one place', '数据、流程与权限集中管理'],
    'lumi.login.feature1Title': ['Everything at a glance', '全局一览'],
    'lumi.login.feature1Copy': ['Key figures and to-dos on one dashboard', '关键数据与待办集中在一个仪表盘'],
    'lumi.login.feature2Title': ['Secure access', '安全可控'],
    'lumi.login.feature2Copy': ['Roles decide what each person can see and do', '角色决定每个人能看到和操作的内容'],
    'lumi.login.feature3Title': ['Works your way', '随心切换'],
    'lumi.login.feature3Copy': ['Switch language and theme any time', '随时切换语言与深浅色'],
    'lumi.login.usernamePlaceholder': ['Enter your username', '请输入用户名'],
    'lumi.login.usernameRequired': ['Enter your username', '请填写用户名'],
    'lumi.login.passwordRequired': ['Enter your password', '请填写密码'],
    'lumi.login.invalid': ['Check your username and password', '请检查用户名和密码'],
    'lumi.login.showPassword': ['Show password', '显示密码'],
    'lumi.login.hidePassword': ['Hide password', '隐藏密码'],
    'lumi.login.remember': ['Remember me', '记住我'],
    'lumi.login.forgot': ['Forgot password', '忘记密码'],
    'lumi.login.forgotHint': ['Ask your administrator to reset it', '请联系管理员重置密码'],
    'lumi.login.demo': ['Demo account', '演示账号'],
    'lumi.login.fillDemo': ['Fill in', '填入'],
    'lumi.login.fillDemoLabel': ['Fill in the demo account', '填入演示账号'],
    'lumi.login.preferences': ['Display preferences', '显示偏好'],
    'lumi.login.links': ['Related links', '相关链接'],
    'lumi.login.workspaceTitle': ['Sign in', '登录工作台'],
    'lumi.login.workspaceHint': ['Continue with your {title} account', '使用你的 {title} 账户继续'],
    'lumi.login.pauseArt': ['Pause artwork', '暂停图形动画'],
    'lumi.login.playArt': ['Play artwork', '播放图形动画'],
    'lumi.login.welcome': ['Welcome back', '欢迎回来'],
    'lumi.login.heroHighlight': ['simple and efficient', '更简单、更高效'],
    'lumi.login.features': ['Features', '功能'],
    'lumi.login.noAccount': ['New here', '还没有账号'],
    'lumi.login.createAccount': ['Create an account', '创建账号'],
    'lumi.account.email': ['Email', '邮箱'],
    'lumi.account.emailPlaceholder': ['you@company.com', 'you@company.com'],
    'lumi.account.emailInvalid': ['Enter a valid email address', '请填写有效的邮箱地址'],
    'lumi.account.passwordShort': ['At least {count} characters', '至少 {count} 个字符'],
    'lumi.account.newPasswordPlaceholder': ['At least {count} characters', '至少 {count} 个字符'],
    'lumi.account.backToSignIn': ['Back to sign in', '返回登录'],
    'lumi.register.title': ['Create your account', '创建账号'],
    'lumi.register.subtitle': ['Details can be changed later', '资料之后可随时修改'],
    'lumi.register.name': ['Name', '姓名'],
    'lumi.register.namePlaceholder': ['Your full name', '你的姓名'],
    'lumi.register.nameRequired': ['Enter your name', '请填写姓名'],
    'lumi.register.failed': ['Account could not be created', '创建账号失败'],
    'lumi.register.failedTitle': ['Sign-up failed', '注册失败'],
    'lumi.register.submit': ['Create account', '创建账号'],
    'lumi.register.submitting': ['Creating account', '正在创建'],
    'lumi.register.haveAccount': ['Already have an account', '已有账号'],
    'lumi.register.signIn': ['Sign in', '去登录'],
    'lumi.forgot.title': ['Reset your password', '重置密码'],
    'lumi.forgot.subtitle': ['We will email you a link to set a new password', '我们会向邮箱发送重设密码的链接'],
    'lumi.forgot.submit': ['Send reset link', '发送重置链接'],
    'lumi.forgot.submitting': ['Sending...', '发送中…'],
    'lumi.forgot.failed': ['Reset link could not be sent; try again later', '重置链接发送失败，请稍后再试'],
    'lumi.forgot.failedTitle': ['Not sent', '发送失败'],
    'lumi.forgot.sentTitle': ['Check your inbox', '请查收邮件'],
    'lumi.forgot.sentCopy': ['If {email} has an account, a one-time link is on its way', '若 {email} 已注册，重置链接将发送至该邮箱'],
    'lumi.forgot.resend': ['Send again', '重新发送'],
    'lumi.reset.title': ['Set a new password', '设置新密码'],
    'lumi.reset.subtitle': ['Use a password you do not use elsewhere', '请设置一个新的安全密码'],
    'lumi.reset.password': ['New password', '新密码'],
    'lumi.reset.confirm': ['Confirm password', '确认密码'],
    'lumi.reset.mismatch': ['Passwords do not match', '两次密码不一致'],
    'lumi.reset.failed': ['Password could not be changed', '密码修改失败'],
    'lumi.reset.failedTitle': ['Not changed', '修改失败'],
    'lumi.reset.submit': ['Save password', '保存密码'],
    'lumi.reset.submitting': ['Saving...', '保存中…'],
    'lumi.reset.doneTitle': ['Password updated', '密码已更新'],
    'lumi.reset.doneCopy': ['Sign in with your new password', '请使用新密码登录'],
    'lumi.reset.missingTitle': ['This link is incomplete', '链接不完整'],
    'lumi.reset.missingCopy': ['Open the email link again or request a new one', '请重新打开邮件链接或申请新链接'],
    'lumi.reset.requestNew': ['Send a new link', '发送新链接'],
    'lumi.page.loadingContent': ['Loading content', '正在加载内容'],
    'lumi.page.tryRefresh': ['Try refreshing the page', '请尝试刷新页面'],
    'lumi.page.renderFailed': ['Page failed to render', '页面渲染失败'],
    'lumi.page.unexpectedError': ['An unexpected error occurred', '发生了意外错误'],
    'lumi.common.retry': ['Retry', '重试'],
    'lumi.example.result': ['Result', '结果'],
    'lumi.settings.allSaved': ['All changes saved', '所有更改已保存'],
    'lumi.settings.discard': ['Discard', '放弃'],
    'lumi.settings.saved': ['Saved', '已保存'],
    'lumi.settings.sections': ['Settings sections', '设置分区'],
    'lumi.choiceMatrix.searchPlaceholder': ['Search items…', '搜索场景…'],
    'lumi.choiceMatrix.selectedCount': ['{selected} / {total} enabled', '已启用 {selected} / {total}'],
    'lumi.choiceMatrix.expandAll': ['Expand all', '展开全部'],
    'lumi.choiceMatrix.collapseAll': ['Collapse all', '收起全部'],
    'lumi.choiceMatrix.emptyFilter': ['No matching items', '无匹配项'],
    'lumi.kanban.board': ['Board', '看板'],
    'lumi.kanban.add': ['Add card to {column}', '在{column}中添加卡片'],
    'lumi.kanban.collapse': ['Collapse {column}', '收起{column}'],
    'lumi.kanban.expand': ['Expand {column}', '展开{column}'],
    'lumi.kanban.count': ['{count} cards', '{count} 张卡片'],
    'lumi.kanban.countLimit': ['{count} of {limit} cards', '{count} 张卡片，上限 {limit}'],
    'lumi.kanban.overLimit': ['{count} cards, over the limit of {limit}', '{count} 张卡片，已超过上限 {limit}'],
    'lumi.kanban.empty': ['No cards', '暂无卡片'],
    'lumi.kanban.instructions': ['Press Space to pick up a card, arrow keys to move it, then Space to drop or Escape to cancel.', '按空格键拿起卡片，用方向键移动，再按空格键放下，按 Esc 取消。'],
    'lumi.kanban.picked': ['Picked up {card}.', '已选中{card}，可用方向键调整位置'],
    'lumi.kanban.position': ['{column}, position {position} of {total}.', '{column}，第 {position} 位，共 {total} 位。'],
    'lumi.kanban.dropped': ['Moved {card} to {column}, position {position}.', '已将{card}移到{column}第 {position} 位。'],
    'lumi.kanban.cancelled': ['Move cancelled. {card} stays in {column}.', '已取消移动，{card}仍在{column}。'],
    'lumi.kanban.cardRole': ['Draggable card', '可拖动的卡片'],
    'lumi.kanban.moveMenu': ['Move {card}', '移动{card}'],
    'lumi.kanban.moveUp': ['Move up', '上移'],
    'lumi.kanban.moveDown': ['Move down', '下移'],
    'lumi.kanban.moveTo': ['Move to {column}', '移到{column}'],
    'lumi.kanban.moveToGroup': ['Column', '列'],
    'lumi.kanban.overdue': ['Overdue · {date}', '已逾期 · {date}'],
    'lumi.kanban.priority': ['Priority: {priority}', '优先级：{priority}'],
    'lumi.kanban.priorityLow': ['Low', '低'],
    'lumi.kanban.priorityMedium': ['Medium', '中'],
    'lumi.kanban.priorityHigh': ['High', '高'],
    'lumi.kanban.priorityUrgent': ['Urgent', '紧急'],
    'lumi.schedule.name': ['Schedule', '日程'],
    'lumi.schedule.today': ['Today', '今天'],
    'lumi.schedule.previousMonth': ['Previous month', '上个月'],
    'lumi.schedule.nextMonth': ['Next month', '下个月'],
    'lumi.schedule.previousWeek': ['Previous week', '上一周'],
    'lumi.schedule.nextWeek': ['Next week', '下一周'],
    'lumi.schedule.view': ['Calendar view', '日历视图'],
    'lumi.schedule.month': ['Month', '月'],
    'lumi.schedule.week': ['Week', '周'],
    'lumi.schedule.more': ['+{count} more', '还有 {count} 项'],
    'lumi.schedule.allDay': ['All day', '全天'],
    'lumi.heatmap.less': ['Less', '少'],
    'lumi.heatmap.more': ['More', '多'],
  }
  const enUS: Record<string, string> = {}
  const zhCN: Record<string, string> = {}
  for (const [key, [en, zh]] of Object.entries(messages)) {
    enUS[key] = en
    zhCN[key] = zh
  }
  return { 'en-US': enUS, 'zh-CN': zhCN }
}

export const adminTranslations: I18nTranslations = /* @__PURE__ */ createAdminTranslations()

/** The app's i18n provider with the Admin's own texts beneath it. */
export function createAdminI18nProvider(provider?: I18nProvider): I18nProvider {
  return extendI18nProvider(provider, adminTranslations, { fallbackLocale: 'en-US' })
}

export interface ResolvedAdminRoute {
  route: AdminRoute
  path: string
  /** The access that guards it: its own, else the nearest ancestor's. */
  access?: AdminRoute['access']
}

interface AdminMenuEntryBase {
  name: string
  label: TextValue
  labelKey?: string
  /** Text entered per locale; see `resolveAdminLabel`. */
  labels?: Record<string, string>
  path?: string
  icon?: string
  resource?: string
  action?: string
  order?: number
  group?: NonNullable<AdminRoute['menu']>['group']
  module?: NonNullable<AdminRoute['menu']>['module']
}

export interface AdminMenuDirectoryItem extends AdminMenuEntryBase {
  type: 'directory'
  children: AdminMenuItem[]
}

export interface AdminMenuPageItem extends AdminMenuEntryBase {
  type?: 'page'
  path: string
}

/** An address outside the Admin; it opens in a new browser tab unless `target` is `_self`. */
export interface AdminMenuLinkItem extends AdminMenuEntryBase {
  type: 'link'
  href: string
  target?: '_blank' | '_self'
}

export type AdminMenuItem = AdminMenuDirectoryItem | AdminMenuPageItem | AdminMenuLinkItem

/** What carries a name to show: a menu item, its group or module, or a route's `menu`. */
export interface AdminLabelSource {
  label: TextValue
  labelKey?: string | undefined
  labels?: Record<string, string> | undefined
}

/** Never a message: tells a missing translation from a real one. */
const UNTRANSLATED = '\u0000'

/**
 * The text of a menu label in the reader's locale:
 * 1. `labels[locale]`, the text entered for that language;
 * 2. the `labelKey` translation, when the messages have one;
 * 3. `labels['en-US']`, then any other entered text;
 * 4. `label`.
 * Empty entries count as missing.
 */
export function resolveAdminLabel(
  source: AdminLabelSource,
  locale: string,
  translate: (key: string, params?: Record<string, unknown>, defaultMessage?: string) => string,
): string {
  const entered = (value: string | undefined): string | undefined => (value?.trim() ? value : undefined)
  const labels = source.labels ?? {}
  const own = entered(Object.hasOwn(labels, locale) ? labels[locale] : undefined)
  if (own)
    return own
  if (source.labelKey) {
    const translated = translate(source.labelKey, undefined, UNTRANSLATED)
    if (translated !== UNTRANSLATED)
      return translated
  }
  return entered(Object.hasOwn(labels, 'en-US') ? labels['en-US'] : undefined)
    ?? Object.values(labels).find(value => entered(value))
    ?? source.label
}

export interface AssertAdminRoutesOptions {
  packageName: string
  reservedNames?: Iterable<string>
  reservedPaths?: Iterable<string>
  hostRouteNames?: ReadonlySet<string>
  hostRoutePaths?: ReadonlySet<string>
}

/** A child route's full path: its own when rooted, else joined onto the parent's. */
export function joinAdminRoutePath(parent: string, path: string): string {
  if (path.startsWith('/'))
    return path
  const base = parent === '/' ? '' : parent.replace(TRAILING_SLASH_RE, '')
  return `${base}/${path}` || '/'
}

/** Resolves a page, module or logo address against the manifest's URL; rooted paths and full URLs stay as written. */
export function resolveAdminSource(src: string, manifestSource: string | AdminManifest): string {
  if (typeof manifestSource !== 'string' || ABSOLUTE_URL_RE.test(src) || src.startsWith('/'))
    return src
  try {
    return new URL(src, manifestSource).toString()
  }
  catch {
    const base = new URL(manifestSource, 'https://lumi.invalid/')
    const resolved = new URL(src, base)
    const path = `${resolved.pathname}${resolved.search}${resolved.hash}`
    return manifestSource.startsWith('/') ? path : path.replace(LEADING_SLASH_RE, '')
  }
}

/** Every route of a manifest with its full path and the access it inherits from the nearest ancestor. */
export function flattenAdminRoutes(routes: AdminRoute[], parent = '/', inherited?: AdminRoute['access']): ResolvedAdminRoute[] {
  return routes.flatMap((route) => {
    const path = joinAdminRoutePath(parent, route.path)
    const access = route.access ?? inherited
    return [{ route, path, ...(access ? { access } : {}) }, ...flattenAdminRoutes(route.children ?? [], path, access)]
  })
}

/** The menu items of a manifest: its routes with a visible `menu`, by `order` and then by position. */
export function createAdminMenu(manifest: AdminManifest): AdminMenuItem[] {
  if (manifest.menu)
    return sortAdminMenuItems(manifest.menu.map(toAdminMenuItem))

  return (
    flattenAdminRoutes(manifest.routes)
      .filter(({ route }) => route.menu && route.menu.hidden !== true)
      // A child without its own access is behind its parent's, so its item is
      // filtered by the same check instead of leading to a refused page.
      .map(({ route, path, access }, index) => ({
        item: {
          type: 'page' as const,
          name: route.name ?? path,
          label: route.menu!.label,
          labelKey: route.menu!.labelKey,
          labels: route.menu!.labels,
          path,
          icon: route.menu!.icon,
          resource: access?.resource,
          action: access?.action,
          group: route.menu!.group,
          module: route.menu!.module,
          order: route.menu!.order,
        },
        index,
      }))
      .sort(
        (left, right) =>
          (left.item.order ?? 100) - (right.item.order ?? 100)
          || left.index - right.index,
      )
      .map(({ item }) => item)
  )
}

function toAdminMenuItem(item: AdminMenuEntry): AdminMenuItem {
  const base = {
    name: item.name,
    label: item.label,
    labelKey: item.labelKey,
    labels: item.labels,
    icon: item.icon,
    order: item.order,
    resource: item.access?.resource,
    action: item.access?.action,
    group: item.group,
    module: item.module,
  }
  if (item.type === 'directory') {
    return {
      ...base,
      type: item.type,
      children: item.children.map(toAdminMenuItem),
    }
  }
  if (item.type === 'link')
    return { ...base, type: item.type, href: item.href, ...(item.target ? { target: item.target } : {}) }
  // An iframe entry is a page of the Admin: `adminMenuRoutes` supplies its route.
  return { ...base, type: 'page', path: item.path }
}

/**
 * The routes that `iframe` menu entries stand for: each shows its address at
 * the entry's `path`, guarded by the entry's `access`. An entry whose path a
 * manifest route already takes adds none and simply opens that route.
 */
export function adminMenuRoutes(manifest: AdminManifest): AdminRoute[] {
  const taken = new Set(flattenAdminRoutes(manifest.routes).map(({ path }) => path))
  const routes: AdminRoute[] = []
  const visit = (items: readonly AdminMenuEntry[]): void => {
    for (const item of items) {
      if (item.type === 'directory') {
        visit(item.children)
      }
      else if (item.type === 'iframe' && !taken.has(item.path)) {
        taken.add(item.path)
        routes.push({
          name: item.name,
          path: item.path,
          page: { iframe: item.iframe },
          ...(item.access ? { access: item.access } : {}),
          // Hidden: the menu entry itself is the navigation; this only names the tab and the frame.
          menu: { label: item.label, ...(item.labelKey ? { labelKey: item.labelKey } : {}), ...(item.labels ? { labels: item.labels } : {}), hidden: true },
        })
      }
    }
  }
  visit(manifest.menu ?? [])
  return routes
}

/** The manifest with the routes of its `iframe` menu entries added; the same object when it has none. */
export function withAdminMenuRoutes(manifest: AdminManifest): AdminManifest {
  const routes = adminMenuRoutes(manifest)
  return routes.length > 0 ? { ...manifest, routes: [...manifest.routes, ...routes] } : manifest
}

function sortAdminMenuItems(items: AdminMenuItem[]): AdminMenuItem[] {
  return items
    .map(item =>
      item.type === 'directory'
        ? { ...item, children: sortAdminMenuItems(item.children) }
        : item,
    )
    .sort((left, right) => (left.order ?? 100) - (right.order ?? 100))
}

/** Returns every navigable menu page in display order; links to other sites are not pages. */
export function flattenAdminMenuPages(
  items: readonly AdminMenuItem[],
): AdminMenuPageItem[] {
  return items.flatMap(item =>
    item.type === 'directory' ? flattenAdminMenuPages(item.children) : item.type === 'link' ? [] : [item],
  )
}

/** The menu items the access provider allows; all of them without one. */
export async function filterAdminMenuByAccess(
  context: Pick<LumiContext, 'accessProvider'>,
  items: AdminMenuItem[],
): Promise<AdminMenuItem[]> {
  const results = await Promise.all(
    items.map(item => filterAdminMenuItem(context, item)),
  )
  return results.filter((item): item is AdminMenuItem => Boolean(item))
}

async function filterAdminMenuItem(
  context: Pick<LumiContext, 'accessProvider'>,
  item: AdminMenuItem,
): Promise<AdminMenuItem | undefined> {
  if (context.accessProvider && item.resource) {
    const allowed = await context.accessProvider.can({
      resource: normalizeResource(item.resource),
      action: item.action ?? 'list',
    })
    if (allowed.can === false)
      return undefined
  }
  if (item.type !== 'directory')
    return item
  const children = await filterAdminMenuByAccess(context, item.children)
  return children.length > 0 ? { ...item, children } : undefined
}

/** Throws when a manifest route takes a name or a path the Admin or the host already uses. */
export function assertAdminRoutesAvailable(manifest: AdminManifest, options: AssertAdminRoutesOptions): void {
  const reservedNames = new Set(options.reservedNames)
  const reservedPaths = new Set(options.reservedPaths)
  const hostRouteNames = options.hostRouteNames ?? new Set<string>()
  const hostRoutePaths = options.hostRoutePaths ?? new Set<string>()

  for (const { route, path } of flattenAdminRoutes(manifest.routes)) {
    if (route.name && reservedNames.has(route.name))
      throw new Error(`[${options.packageName}] manifest route name "${route.name}" is reserved by Admin`)
    if (reservedPaths.has(path))
      throw new Error(`[${options.packageName}] manifest route path "${path}" is reserved by Admin`)
    if (route.name && hostRouteNames.has(route.name))
      throw new Error(`[${options.packageName}] manifest route name "${route.name}" conflicts with a host route`)
    if (hostRoutePaths.has(path))
      throw new Error(`[${options.packageName}] manifest route path "${path}" conflicts with a host route`)
  }
}
