import type { FilterOption, TreeNode } from '@duxweb/lumi-ui/catalog'
import {
  agentContextItemSchema,
  chartComponentDefinition,
  treeNodeSchema,
  uiComponentDefinitions,
} from '@duxweb/lumi-ui/catalog'
import { choiceSourceSchema, composeDefinitions, dataTargetSchema, dictionarySourceSchema, lumiActionDefinitions, lumiComponentDefinitions, optionsSourceSchema, queryPropsSchema, requestParamsSchema, treeSourceSchema, uploadRequestSchema } from '@duxweb/lumi/catalog'
import { z } from 'zod'
import { promptMentionsSchema } from '../config.js'

const recoverableState = z.strictObject({
  kind: z.enum(['empty', 'error', 'permission', 'offline', 'timeout']),
  title: z.string(),
  reason: z.string(),
  nextStep: z.string(),
  actionLabel: z.string().optional(),
  disabled: z.boolean().optional(),
})
const state = z
  .union([
    recoverableState,
    z.strictObject({ kind: z.literal('idle') }),
    z.strictObject({
      kind: z.literal('loading'),
      label: z.string().optional(),
    }),
    z.strictObject({
      kind: z.literal('success'),
      title: z.string(),
      message: z.string(),
    }),
  ])
  .optional()
const tone = z.enum([
  'neutral',
  'primary',
  'success',
  'warning',
  'danger',
  'info',
])
const stringOrNumber = z.union([z.string(), z.number()])
const positiveInt = z.number().int().positive()
const unknownRecord = z.record(z.string(), z.unknown())
const metricBaseFields = {
  label: z.string(),
  value: stringOrNumber,
  unit: z.string().optional(),
  icon: z.string().optional(),
  description: z.string().optional(),
  change: z.string().optional(),
  tone: tone.optional(),
  series: z.array(z.number()).optional(),
  chart: z.enum(['bar', 'line', 'area', 'progress', 'none']).optional(),
  progress: z.number().min(0).max(100).optional(),
}
const chartPointBaseFields = {
  key: z.string(),
  label: z.string(),
  value: z.number(),
  display: z.string().optional(),
}
const header = { title: z.string(), description: z.string().optional(), state }

// eslint-disable-next-line ts/explicit-function-return-type -- preserve exact Zod schema inference
function extendUi<
  S extends z.ZodRawShape,
  C extends z.core.$ZodObjectConfig,
  D extends { props: z.ZodObject<S, C> },
  E extends z.ZodRawShape,
>(def: D, extra: E) {
  return { ...def, props: def.props.extend(extra) }
}

// eslint-disable-next-line ts/explicit-function-return-type -- preserve exact Zod schema inference
function withOptionalOptions<
  S extends z.ZodRawShape & { options: z.ZodTypeAny },
  C extends z.core.$ZodObjectConfig,
  D extends { props: z.ZodObject<S, C> },
  Src extends z.ZodTypeAny,
>(def: D, source: Src) {
  return {
    ...def,
    props: def.props.extend({
      options: def.props.shape.options.optional(),
      source: source.optional(),
    }),
  }
}
export const adminComponentDefinitions = {
  DashboardPage: {
    props: z.strictObject({
      ...header,
      metrics: z
        .array(
          z.strictObject({
            key: z.string(),
            ...metricBaseFields,
          }),
        )
        .optional(),
    }),
    slots: ['default', 'actions', 'meta'],
    events: [],
    description: 'Dashboard metrics and content panels.',
  },
  DetailPage: {
    props: z.strictObject({
      ...header,
      fields: z.array(
        z.strictObject({
          key: z.string(),
          label: z.string(),
          value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
          hint: z.string().optional(),
        }),
      ),
      timeline: uiComponentDefinitions.Timeline.props.optional(),
      timelineTitle: z.string().optional(),
    }),
    slots: ['default', 'actions', 'status'],
    events: [],
    description: 'Record summary, content and activity.',
  },
  AuthForm: {
    props: z.strictObject({}),
    slots: [],
    events: [],
    description: 'The active sign-in or registration form inside a custom account page.',
  },
  SettingsPage: {
    props: z.strictObject({
      ...header,
      sections: z.array(
        z.strictObject({
          value: z.string(),
          label: z.string(),
          /** An icon before the label in the section list. */
          icon: z.string().optional(),
          title: z.string().optional(),
          description: z.string().optional(),
          disabled: z.boolean().optional(),
          content: z.string().optional(),
          /** `rows` for sections built from SettingsForm cards; `content` wraps the section in one card. */
          layout: z.enum(['content', 'rows']).optional(),
          /** Hide the section heading when its SettingsForm cards already carry titles. */
          showHeader: z.boolean().optional(),
        }),
      ),
      value: z.string().optional(),
      dirty: z.boolean().optional(),
      navLabel: z.string().optional(),
    }),
    slots: ['default', 'actions', 'status'],
    events: ['change'],
    description:
      'Bound settings navigation. Default children can use visible to select section content.',
  },
  SettingsForm: {
    props: dataTargetSchema
      .extend({
        title: z.string(),
        description: z.string().optional(),
        /** @deprecated Settings headings are text only. This value is ignored. */
        icon: z.string().optional(),
        id: stringOrNumber.optional(),
        valuesPath: z.string().startsWith('/'),
        initialValues: unknownRecord.optional(),
        fields: z.array(z.string()).optional(),
        rules: z.unknown().optional(),
        saveMode: z.enum(['auto', 'manual']).optional(),
        columns: z.union([z.literal(1), z.literal(2)]).optional(),
        saveLabel: z.string().optional(),
      })
      .strict(),
    slots: ['default'],
    events: ['saved'],
    description:
      'One settings card bound to a record. `auto` (default) saves each change through submitForm: choices on change, typed fields on blur or Enter, invalid values stay unsent. `manual` adds Discard and Save for changes that need confirmation. Bind fields to paths under valuesPath.',
  },
  DataGrid: {
    props: uiComponentDefinitions.Table.props.extend({
      page: positiveInt,
      pageSize: positiveInt,
      total: z.number().nonnegative(),
      state: recoverableState.optional(),
      pageSizeOptions: z.array(z.number()).optional(),
      /** Show the leading "Reference in chat" quick button in each row's actions column when the AI assistant is enabled (defaults to true). */
      aiReference: z.boolean().optional(),
    }),
    slots: ['rowActions'],
    events: [
      'pageChange',
      'pageSizeChange',
      'sort',
      'selectionChange',
      'rowClick',
      'rowAction',
      'bulkAction',
    ],
    description: 'Controlled Admin results grid with pagination. `rowActions` works as on Table. `bulkActions` show a selection bar over the grid; `bulkAction` binds the pressed value to `activeAction`.',
  },
  FilterBar: {
    props: uiComponentDefinitions.Filters.props.extend({
      title: z.string().optional(),
      description: z.string().optional(),
    }),
    slots: ['toolbarStart', 'toolbarEnd'],
    events: ['change'],
    description: 'Admin filter toolbar. Bind value to query filters.',
  },
  EmptyState: {
    props: recoverableState.extend({
      compact: z.boolean().optional(),
      surface: z.enum(['plain', 'dashed', 'card']).optional(),
    }),
    slots: ['actions'],
    events: [],
    description: 'Accessible recoverable Admin page state.',
  },
  Page: {
    props: z.strictObject({
      width: z.enum(['full', 'content', 'wide']).optional(),
      stack: z.boolean().optional(),
      className: z.string().optional(),
      ariaLabel: z.string().optional(),
    }),
    slots: ['default'],
    events: [],
    description: 'Admin page surface. `stack` spaces several sections (cards, grids, tables) with the standard section gap.',
  },
  PageHeader: {
    props: z.strictObject(header),
    slots: ['actions', 'meta'],
    events: [],
    description: 'Admin page heading and action slots.',
  },
  PageFrame: {
    props: uiComponentDefinitions.Frame.props,
    slots: [
      'default',
      'titleEnd',
      'headerStart',
      'headerEnd',
      'aside',
      'body',
      'summary',
    ],
    events: [],
    description: 'Admin page frame with composition slots.',
  },
  Example: {
    props: z.strictObject({
      id: z.string(),
      title: z.string(),
      description: z.string().optional(),
      className: z.string().optional(),
    }),
    slots: ['default'],
    events: [],
    description: 'A documented example card: the live result of its children, and a Code view that shows them as a native Spec. `id` names the card for in-page links (`#id`) and must be unique on the page. The Code view reads the page Spec, so it appears on pages rendered by LumiSpecPage or under LumiSpecSource.',
  },
  AgentWorkspace: {
    props: z.strictObject({
      endpoint: z.string().optional(),
      resource: z.string().optional(),
      dataProviderName: z.string().optional(),
      body: unknownRecord.optional(),
      param: z.string().optional(),
      placeholder: z.string().optional(),
      emptyTitle: z.string().optional(),
      emptyDescription: z.string().optional(),
      suggestions: uiComponentDefinitions.PromptInput.props.shape.suggestions,
      /** @ references in the composer; `sources` searches one DataProvider resource per tab. */
      mentions: promptMentionsSchema.optional(),
      /** Slash commands; one with a `prompt` fills the composer, others are sent as their label. */
      commands: uiComponentDefinitions.PromptInput.props.shape.commands,
      ariaLabel: z.string().optional(),
    }),
    slots: [],
    events: [],
    description: 'A full-page conversation with an agent endpoint that answers with an AI SDK UI message stream: the conversations, the thread and the composer over one Lumi agent session. The conversations come from the DataProvider `resource` (default `agent-sessions`): its list fills the session list, `getOne` loads a conversation, and it refreshes after each reply. The open conversation is the `param` query parameter (default `session`), so it survives a reload. In the dual layout the conversations take the shell\'s second column in place of the module menu; elsewhere the page shows them in a column of its own. Use it as the page root.',
  },
  ListPage: {
    props: dataTargetSchema
      .extend({
        ...header,
        title: header.title.optional(),
        statePath: z.string().startsWith('/').optional(),
        columns: uiComponentDefinitions.Table.props.shape.columns,
        striped: uiComponentDefinitions.Table.props.shape.striped,
        columnDividers: uiComponentDefinitions.Table.props.shape.columnDividers,
        headerBold: uiComponentDefinitions.Table.props.shape.headerBold,
        hoverHighlight: uiComponentDefinitions.Table.props.shape.hoverHighlight,
        defaultAlign: uiComponentDefinitions.Table.props.shape.defaultAlign,
        showSummary: uiComponentDefinitions.Table.props.shape.showSummary,
        summaryBold: uiComponentDefinitions.Table.props.shape.summaryBold,
        summaryFixed: uiComponentDefinitions.Table.props.shape.summaryFixed,
        summaryLabel: uiComponentDefinitions.Table.props.shape.summaryLabel,
        showGrandSummary: uiComponentDefinitions.Table.props.shape.showGrandSummary,
        grandSummaryLabel: uiComponentDefinitions.Table.props.shape.grandSummaryLabel,
        grandSummary: uiComponentDefinitions.Table.props.shape.grandSummary,
        aggregate: z.strictObject({
          url: requestParamsSchema.shape.url,
          method: requestParamsSchema.shape.method,
          totalKey: z.string().min(1).optional().describe('Field populated with the total number of matching records.'),
        }).optional().describe('Fetch totals with the list filters, without pagination. Scalar fields supply the grand summary unless grandSummary is provided.'),
        rowKey: z.string().optional(),
        /** Rows nest by their `childrenField` array (default `children`); the resource pages the top level and returns each row's sub-rows with it. */
        tree: uiComponentDefinitions.Table.props.shape.tree,
        childrenField: uiComponentDefinitions.Table.props.shape.childrenField,
        defaultExpandDepth: uiComponentDefinitions.Table.props.shape.defaultExpandDepth,
        pageSize: z.number().positive().optional(),
        /** Page-size presets default to 10, 20, 30, 50 and 100; `false` hides both presets and custom entry. */
        pageSizeOptions: z.union([z.array(positiveInt).min(1), z.literal(false)]).optional(),
        /** Page, page size and sort in the address query; a string prefixes the parameter names. */
        syncWithLocation: z.union([z.boolean(), z.string()]).optional(),
        filters: queryPropsSchema.shape.filters,
        /** Named views as tabs over the results; each adds its `filters`. An "All" view leads them. */
        views: z.array(z.strictObject({ name: z.string(), label: z.string(), filters: queryPropsSchema.shape.filters })).optional(),
        /** Filter fields kept with the table; their values join the list's filters. A field's `source` loads its options from a resource. */
        filterFields: uiComponentDefinitions.Filters.props.shape.schema.shape.fields.optional(),
        /** `inline` sets the filters beside the search box; `panel` puts them behind a Filters toggle. Unset, more than four fields make a panel. */
        filterLayout: z.enum(['inline', 'panel']).optional(),
        /** The search box; `false` leaves it out. Its text is sent as the `field` filter, `keyword` by default. */
        search: z.union([z.boolean(), z.strictObject({ field: z.string().optional(), placeholder: z.string().optional() })]).optional(),
        selectedKeys: z.array(stringOrNumber).optional(),
        activeRow: unknownRecord.optional(),
        activeAction: z.string().optional(),
        selectable: z.boolean().optional(),
        bulkActions: uiComponentDefinitions.Table.props.shape.bulkActions,
        /** Show the leading "Reference in chat" quick button in each row's actions column when the AI assistant is enabled (defaults to true). */
        aiReference: z.boolean().optional(),
      })
      .strict(),
    slots: ['actions', 'summary', 'toolbar', 'aside', 'rowActions'],
    events: ['rowClick', 'rowAction', 'selectionChange', 'bulkAction'],
    description:
      'Data-backed Admin list with pagination and sorting in the native page Store. `actions` holds page controls; `summary` sits below the page header and above the filters/results, for KPI / StatStrip summary cards; `toolbar` sits between the header and the results, for a FilterBar whose bound value the `filters` of the list read; `rowActions` works as on Table. The footer offers `pageSizeOptions` (10, 20, 30, 50 and 100 by default) and a custom positive integer. Changing the size reloads the first page with the same filters. With `syncWithLocation` page, page size and sort also live in the address query (`page`, `pageSize`, `sort=field:asc`), so reloads, shared links and back/forward restore them. `bulkActions` show a selection bar over the results; `bulkAction` binds the pressed value to `activeAction` beside the bound `selectedKeys`. The search box sends its text as the `keyword` filter unless `search` is `false`; `views` are tabs that each add filters, and `filterFields` sit beside the search box, or behind a Filters toggle when there are many or `filterLayout` is `panel`. A `switch` column or an `editable` one saves a changed value with an update of that one field.',
  },
  FormPage: {
    props: dataTargetSchema
      .extend({
        ...header,
        id: stringOrNumber.optional(),
        valuesPath: z.string().startsWith('/'),
        initialValues: unknownRecord.optional(),
        resultPath: z.string().startsWith('/').optional(),
        rules: z.unknown().optional(),
        saveLabel: z.string().optional(),
        savedToast: z.union([z.string(), z.literal(false)]).optional(),
        layout: z.enum(['centered', 'publish']).optional(),
      })
      .strict(),
    slots: ['default', 'aside', 'actions'],
    events: ['saved'],
    description:
      'Admin form with business validation, dirty guards and one native value path. `resultPath` stores the successful response in page state before `saved`, for a result view such as a one-time credential. A save raises a success toast (`savedToast` replaces its text, `false` silences it) and a failed save a danger toast, so a page adds no feedback of its own.',
  },
  // Dashboard widgets. Only serializable props are exposed; formatting
  // callbacks stay in React, so backend-served dashboards use display strings.
  DashboardCard: {
    props: z.strictObject({
      title: z.string(),
      description: z.string().optional(),
      span: z.literal('full').optional(),
      flush: z.boolean().optional(),
    }),
    slots: ['default', 'action', 'footer'],
    events: [],
    description: 'Dashboard panel: one surface with a title, an optional header action and footer line.',
  },
  MetricCard: {
    props: z.strictObject({
      ...metricBaseFields,
      scale: z.enum(['md', 'sm']).optional(),
    }),
    slots: [],
    events: [],
    description: 'A headline figure with unit, change chip and optional sparkline.',
  },
  StatStrip: {
    props: z.strictObject({
      items: z.array(z.strictObject({
        key: z.string(),
        label: z.string(),
        icon: z.string().optional(),
        value: stringOrNumber,
        badge: z.string().optional(),
        hint: z.string().optional(),
        change: z.string().optional(),
        series: z.array(z.number()).optional(),
        tone: tone.optional(),
      })),
      ariaLabel: z.string().optional(),
    }),
    slots: [],
    events: [],
    description: 'Totals for the table below, from the same query snapshot as its rows.',
  },
  MatrixChart: {
    props: z.strictObject({
      points: z.array(z.strictObject({
        ...chartPointBaseFields,
        note: z.string().optional(),
      })),
      ariaLabel: z.string(),
      rows: positiveInt.optional(),
      max: z.number().optional(),
      labelEvery: positiveInt.optional(),
    }),
    slots: [],
    events: [],
    description: 'Dot-matrix trend for a daily series, with an accessible list of values.',
  },
  Heatmap: {
    props: z.strictObject({
      rows: z.array(z.string()),
      columns: z.array(z.string()),
      cells: z.array(z.strictObject({
        row: z.number().int().min(0),
        col: z.number().int().min(0),
        value: z.number().min(0),
        label: z.string().optional(),
      })),
      ariaLabel: z.string(),
      tone: z.enum(['primary', 'brand', 'success', 'info', 'warning']).optional(),
      fit: z.enum(['none', 'window', 'bucket']).optional(),
      caption: z.string().optional(),
      showLegend: z.boolean().optional(),
    }),
    slots: [],
    events: [],
    description: 'Density grid for calendar activity or weekday-by-hour distributions, mapped onto five tone levels.',
  },
  BarChart: {
    props: z.strictObject({
      points: z.array(z.strictObject({
        ...chartPointBaseFields,
        tone: tone.optional(),
      })),
      ariaLabel: z.string(),
      tone: tone.optional(),
      /** `peak` (default), `none`, or the `key` of the column to emphasise. */
      highlight: z.string().optional(),
      caption: z.string().optional(),
      showValues: z.boolean().optional(),
      axis: z.boolean().optional(),
      max: z.number().positive().optional(),
    }),
    slots: [],
    events: [],
    description: 'Column chart for a handful of categories or days, on dashed gridlines with a value axis and a hover reading. The `highlight` column (the peak by default) is drawn in the full tone and the rest in a tint; `showValues` prints each reading above its column.',
  },
  ProportionList: {
    props: z.strictObject({
      items: z.array(z.strictObject({
        key: z.string(),
        label: z.string(),
        value: z.number(),
        tone: tone.optional(),
        display: z.string().optional(),
        other: z.boolean().optional(),
      })),
      ariaLabel: z.string(),
      tone: tone.optional(),
      sort: z.enum(['desc', 'none']).optional(),
      showShare: z.boolean().optional(),
      valueTone: z.enum(['default', 'muted']).optional(),
    }),
    slots: [],
    events: [],
    description: 'Ranking of items by value: label, reading and an optional share of the total over a thin bar measured against the largest item. Sorted descending by default; an `other` item stays last in a neutral tone. `valueTone: "muted"` sets the reading back as a secondary count.',
  },
  FunnelChart: {
    props: z.strictObject({
      stages: z.array(z.strictObject(chartPointBaseFields)),
      ariaLabel: z.string(),
      color: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
      scale: z.enum(['sqrt', 'linear']).optional(),
    }),
    slots: [],
    events: [],
    description: 'Centred conversion funnel: ordered stages as tapering bands joined by trapezoid connectors, stepping down one palette colour. Each stage shows its count and share of the first; each connector shows the conversion from the stage above, with the drop-off in the hover reading.',
  },
  RecordList: {
    props: z.strictObject({
      items: z.array(z.strictObject({
        key: z.string(),
        title: z.string().optional(),
        titleKey: z.string().optional(),
        titleParams: unknownRecord.optional(),
        description: z.string().optional(),
        status: z.strictObject({ label: z.string().optional(), labelKey: z.string().optional(), tone: tone.optional() }).optional(),
        value: z.string().optional(),
        meta: z.string().optional(),
        timestamp: z.string().optional(),
        checked: z.boolean().optional(),
        progress: z.strictObject({
          value: z.number(),
          max: z.number().optional(),
          tone: z.enum(['default', 'brand', 'success', 'warning', 'danger']).optional(),
        }).optional(),
      })),
      title: z.string().optional(),
      ariaLabel: z.string().optional(),
      loading: z.boolean().optional(),
      emptyLabel: z.string().optional(),
    }),
    slots: [],
    events: [],
    description: 'Compact record rows for a feed, drawer or dashboard side panel. API rows may provide titleKey/titleParams and status.labelKey instead of translated strings; timestamp is formatted in the active locale. `checked` adds a leading checkbox; `progress` adds a bar. Use Table for sortable or paginated records.',
  },
  Article: {
    props: z.strictObject({
      title: z.string(),
      /** A standfirst under the title. */
      summary: z.string().optional(),
      author: z.strictObject({
        name: z.string(),
        avatar: z.string().optional(),
        /** Reads after the name, e.g. `Product team`. */
        role: z.string().optional(),
      }).optional(),
      /** Display text for the date, e.g. `Nov 8, 2026`. */
      publishedAt: z.string().optional(),
      /** E.g. `6 min read`. */
      readingTime: z.string().optional(),
      tags: z.array(z.string()).optional(),
      cover: z.strictObject({
        src: z.string(),
        alt: z.string().optional(),
        caption: z.string().optional(),
      }).optional(),
      /** The body: Markdown, or an HTML fragment that is sanitized before it is drawn. */
      content: z.string(),
      /** `markdown` (default) or `html`. */
      format: z.enum(['markdown', 'html']).optional(),
      /** A contents list of the body's h2 and h3 headings beside it on wide screens. Defaults to true. */
      toc: z.boolean().optional(),
      tocTitle: z.string().optional(),
    }),
    slots: ['actions', 'default'],
    events: [],
    description: 'A readable article: tags, title, standfirst, author with date and reading time, an optional cover figure, then the body in the Prose styles from Markdown or sanitized HTML. On wide screens a contents list of the body\'s h2 and h3 headings follows the reading position beside it. `actions` sits beside the byline (edit, share); `default` follows the body, for related records or comments.',
  },
  Pipeline: {
    props: z.strictObject({
      stages: z.array(z.strictObject({
        key: z.string(),
        label: z.string(),
        value: z.number(),
        tone: z.enum(['neutral', 'muted', 'success', 'warning', 'danger', 'info']).optional(),
      })),
      ariaLabel: z.string(),
    }),
    slots: [],
    events: [],
    description: 'Where work piles up across ordered stages: one population split in a single bar, e.g. orders by status. Use FunnelChart when each stage is a subset of the one before.',
  },
  Segmented: {
    props: z.strictObject({
      options: z.array(z.strictObject({ value: z.string(), label: z.string() })),
      value: z.string(),
      ariaLabel: z.string(),
    }),
    slots: [],
    events: ['change'],
    description: 'A small set of exclusive views of the same data; bind value with $bindState.',
  },
  SkuEditor: {
    props: z.strictObject({
      /** `{ attributes: [{ name, values }], variants: [{ key, options, price, stock, sku }] }`; bind with $bindState. */
      value: z.strictObject({
        attributes: z.array(z.strictObject({ name: z.string(), values: z.array(z.string()) })),
        variants: z.array(z.looseObject({
          key: z.string(),
          options: z.record(z.string(), z.string()),
          price: z.number().nullable().optional(),
          stock: z.number().nullable().optional(),
          sku: z.string().optional(),
        })),
      }).optional(),
      /** Field errors such as submitForm's `fieldErrors`; bind with $bindState to clear a cell's message when it is edited. */
      errors: z.record(z.string(), z.string()).optional(),
      /** Error path of the bound value, e.g. `sku`: variant cells read `sku.variants.2.price`. */
      name: z.string().optional(),
      /** Matrix columns; each variant stores its value under `key`. Omitted: `price` (currency, required), `stock` (number, required), `sku` (text). */
      columns: z.array(z.strictObject({
        key: z.string(),
        /** Defaults to the built-in label for `price`, `stock` and `sku`, else the key. */
        label: z.string().optional(),
        kind: z.enum(['number', 'currency', 'text', 'select']),
        required: z.boolean().optional(),
        width: z.union([z.number(), z.string()]).optional(),
        /** Currency columns default to `pricePrefix`. */
        prefix: z.string().optional(),
        suffix: z.string().optional(),
        /** Currency columns default to `precision`. */
        precision: z.number().int().min(0).max(6).optional(),
        min: z.number().optional(),
        max: z.number().optional(),
        placeholder: z.string().optional(),
        /** Choices of a `select` column. */
        options: z.array(z.strictObject({ value: stringOrNumber, label: z.string() })).optional(),
        /** Value of a new combination that inherits nothing for this column. */
        defaultValue: z.union([z.string(), z.number(), z.null()]).optional(),
        /** Header button that copies the first row's value to every row; on by default except for text columns such as codes. */
        fill: z.boolean().optional(),
      })).min(1).optional(),
      /** Wording of this instance, so the matrix can read as models, bundles or plans instead of combinations. `count` and `filled` take `{count}`; `attributeValues` and `removeAttribute` take `{name}`. */
      labels: z.strictObject({
        title: z.string().optional(),
        count: z.string().optional(),
        empty: z.string().optional(),
        /** Tooltip of the header button that applies the first row to all. */
        fill: z.string().optional(),
        /** Announced after a fill, e.g. `Applied to {count} rows`. */
        filled: z.string().optional(),
        attributes: z.string().optional(),
        attributeName: z.string().optional(),
        attributeNamePlaceholder: z.string().optional(),
        valuesPlaceholder: z.string().optional(),
        attributeValues: z.string().optional(),
        addAttribute: z.string().optional(),
        removeAttribute: z.string().optional(),
      }).optional(),
      /** `tooltip` (default) shows a cell's message above it so matrix rows keep one height; `inline` writes it under the control. */
      errorDisplay: z.enum(['inline', 'tooltip']).optional(),
      maxAttributes: z.number().int().min(1).optional(),
      /** Prefix of currency columns, e.g. `¥`. */
      pricePrefix: z.string().optional(),
      /** Decimals of currency columns. */
      precision: z.number().int().min(0).max(6).optional(),
      disabled: z.boolean().optional(),
      readonly: z.boolean().optional(),
      ariaLabel: z.string().optional(),
      className: z.string().optional(),
    }),
    slots: [],
    events: ['change'],
    description: 'Specifications (e.g. Color, Size) as tag inputs, with every combination generated below as a matrix row. `columns` sets what each row edits (number, currency, text or select; default price, stock and code) and `labels` renames the chrome, e.g. to models or bundles. Changing specifications keeps values for combinations that remain; a button beside a column header copies the value of the first row to every row (numeric and select columns by default, `fill` per column).',
  },
  Kanban: {
    props: z.strictObject({
      columns: z.array(z.strictObject({
        value: z.string(),
        title: z.string(),
        limit: z.number().int().nonnegative().optional(),
        collapsed: z.boolean().optional(),
        done: z.boolean().optional(),
      })),
      value: z.array(z.looseObject({
        id: stringOrNumber,
        title: z.string(),
        description: z.string().optional(),
        tags: z.array(z.strictObject({ label: z.string(), tone: uiComponentDefinitions.Badge.props.shape.tone })).optional(),
        assignee: z.strictObject({ name: z.string(), src: z.string().nullish() }).optional(),
        dueDate: z.string().optional(),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      })),
      columnField: z.string().optional(),
      rankField: z.string().optional(),
      move: z.strictObject({
        id: stringOrNumber,
        from: z.string(),
        to: z.string(),
        index: z.number(),
        rank: z.number(),
      }).nullish(),
      activeColumn: z.string().nullish(),
      activeCard: stringOrNumber.nullish(),
      today: z.string().optional(),
      ariaLabel: z.string().optional(),
      readonly: z.boolean().optional(),
      loading: z.boolean().optional(),
    }),
    slots: [],
    events: ['move', 'add', 'cardClick'],
    description: 'Columns of cards moved by drag and drop or from the keyboard (Space, arrows, Space). Each card names its column in `columnField` (default `status`). On `move` the bound `move` holds `{ id, from, to, index, rank }`; persist `to` and `rank` with `update`. Feed `value` from Query data or bind it with $bindState; `add` writes the column to `activeColumn`, `cardClick` writes the card id to `activeCard`.',
  },
  ScheduleCalendar: {
    props: z.strictObject({
      events: z.array(z.looseObject({
        id: stringOrNumber,
        title: z.string(),
        start: z.string(),
        end: z.string().optional(),
        allDay: z.boolean().optional(),
        tone: tone.optional(),
      })),
      view: z.enum(['month', 'week']).optional(),
      date: z.string().optional(),
      weekStartsOn: z.number().int().min(0).max(6).optional(),
      locale: z.string().optional(),
      today: z.string().optional(),
      startHour: z.number().int().min(0).max(23).optional(),
      endHour: z.number().int().min(1).max(24).optional(),
      maxEvents: positiveInt.optional(),
      activeDate: z.string().nullish(),
      activeEvent: stringOrNumber.nullish(),
      ariaLabel: z.string().optional(),
      loading: z.boolean().optional(),
    }),
    slots: [],
    events: ['viewChange', 'dateChange', 'dayClick', 'eventClick'],
    description: 'Month and week calendar of dated events as tone chips; extra events in a month cell fold into a "+N more" menu. Bind `view` and `date` with $bindState to drive a Query for the visible range. `dayClick` writes `YYYY-MM-DD` to `activeDate`; `eventClick` writes the event id to `activeEvent`. Weekday names and the first day of the week follow the locale.',
  },
  TreeFilter: {
    props: z.strictObject({
      items: z.array(treeNodeSchema).optional(),
      source: treeSourceSchema.optional(),
      value: stringOrNumber.nullish(),
      subtree: z.array(stringOrNumber).nullish(),
      title: z.string().optional(),
      allLabel: z.string().optional(),
      showAll: z.boolean().optional(),
      searchable: z.boolean().optional(),
      defaultExpandAll: z.boolean().optional(),
      loading: z.boolean().optional(),
      ariaLabel: z.string().optional(),
    }),
    slots: [],
    events: ['change'],
    description: 'Side panel tree that narrows a list to one branch, placed in the ListPage `aside` slot. Bind `value` to the state path a ListPage filter reads (`eq`), or bind `subtree` for the chosen node and its loaded descendants (`in`). `null` means every record. Nodes come from static `items` or a `source` resource.',
  },
  AssistantContext: {
    props: z.strictObject({
      /** Bind it to state, e.g. the table's selected rows mapped to items. */
      items: z.array(agentContextItemSchema).optional(),
    }),
    slots: [],
    events: [],
    description: 'Tells the Shell\'s assistant what this page is about while the page is open: each item becomes a context chip the reader can remove before sending, and leaves when the page closes or the items change. Renders nothing; place it anywhere in the page.',
  },
  Include: {
    props: z.strictObject({
      /** The page to show here, the way a route names its page: a site path, one relative to the manifest, or a name the panel's `pages` endpoint serves. */
      src: z.string().min(1),
      /** Values the included page reads at `/include/params`; bind them, e.g. `{ "id": { "$state": "/route/params/id" } }`. */
      params: unknownRecord.optional(),
    }),
    slots: [],
    events: [],
    description: 'Another JSON page in place of this element, for a block several pages share. It loads when first shown and is cached by src; its state is its own, with params at /include/params, and it starts afresh when params change. A page that includes itself, directly or further down, or includes nested deeper than 8, shows an error.',
  },
  AuditLog: {
    props: z.strictObject({
      resource: z.string().min(1),
      /** One record's history, e.g. `{ "$state": "/route/params/id" }`; the resource's without it. */
      id: stringOrNumber.optional(),
      pageSize: positiveInt.optional(),
      dataProviderName: z.string().optional(),
      empty: z.string().optional(),
      ariaLabel: z.string().optional(),
    }),
    slots: [],
    events: [],
    description: 'The change history of a resource or one record from the app\'s audit log provider, as an activity feed: who created, updated (with the fields), deleted or imported what, and when. It refreshes after every write to the resource. Place it in a DetailPage or a DashboardCard.',
  },
  RecordPicker: {
    props: dataTargetSchema
      .extend({
        filters: queryPropsSchema.shape.filters,
        columns: uiComponentDefinitions.Table.props.shape.columns,
        rowKey: z.string().optional(),
        labelField: z.string().optional(),
        searchField: z.string().optional(),
        multiple: z.boolean().optional(),
        value: z.union([z.null(), z.string(), z.number(), z.array(stringOrNumber)]).optional(),
        placeholder: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        pageSize: positiveInt.optional(),
        disabled: z.boolean().optional(),
        readonly: z.boolean().optional(),
        invalid: z.boolean().optional(),
        ariaLabel: z.string().optional(),
        checks: uiComponentDefinitions.Select.props.shape.checks,
      })
      .strict(),
    slots: [],
    events: ['change'],
    description: 'Form field whose value is one record key (or, with `multiple`, a list of keys) picked from a searchable, paged table in a dialog. Chosen keys show as tags; preselected keys are read by ID so their labels show. `searchField` adds a search box filtering with `like`.',
  },
  SchemaFields: {
    props: z.strictObject({
      fields: z.array(
        z.object({
          key: z.string().min(1).optional(),
          name: z.string().min(1).optional(),
          label: z.string().optional(),
          type: z.string().optional(),
          required: z.boolean().optional(),
          sensitive: z.boolean().optional(),
          visibleWhen: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
          default: z.unknown().optional(),
          placeholder: z.string().optional(),
          help: z.string().optional(),
          description: z.string().optional(),
          options: z.array(z.union([
            z.string(),
            z.number(),
            z.strictObject({
              value: stringOrNumber,
              label: z.string(),
              description: z.string().optional(),
              disabled: z.boolean().optional(),
            }),
          ])).optional(),
          language: z.string().optional(),
          rows: positiveInt.optional(),
          min: z.number().optional(),
          max: z.number().optional(),
          step: z.number().optional(),
          disabled: z.boolean().optional(),
          readonly: z.boolean().optional(),
        }).refine(field => Boolean(field.key || field.name), { message: 'Each schema field needs `key` or `name`.' }),
      ).optional(),
      source: z.strictObject({
        resource: z.string().min(1),
        dataProviderName: z.string().optional(),
        meta: unknownRecord.optional(),
        filters: queryPropsSchema.shape.filters,
        dependsOn: z.record(z.string(), z.string().startsWith('/')).optional(),
        keyField: z.string().optional(),
        fieldsField: z.string().optional(),
        labelField: z.string().optional(),
        descriptionField: z.string().optional(),
        pageSize: positiveInt.optional(),
      }).optional(),
      match: z.union([z.string(), z.number(), z.null()]).optional(),
      value: z.union([unknownRecord, z.string(), z.null()]).optional(),
      valueFormat: z.enum(['object', 'json']).optional(),
      title: z.string().optional(),
      description: z.string().optional(),
      showDescription: z.boolean().optional(),
      emptyText: z.string().optional(),
      columns: z.union([z.literal(1), z.literal(2)]).optional(),
      disabled: z.boolean().optional(),
      readonly: z.boolean().optional(),
      invalid: z.boolean().optional(),
      ariaLabel: z.string().optional(),
      checks: uiComponentDefinitions.Select.props.shape.checks,
    }),
    slots: [],
    events: ['change'],
    description: 'Dynamic form fields generated from a backend field schema (static `fields` or a remote `source` matched by `match`, e.g. a selected driver or kind). Binds either a plain object or a JSON string (`valueFormat: "json"`), seeds field defaults on selection, and clears stale keys when switching `match`.',
  },
  ChoiceMatrix: {
    props: z.strictObject({
      rows: z.array(z.strictObject({
        key: z.string().min(1),
        label: z.string(),
        description: z.string().optional(),
        group: z.string().optional(),
        groupLabel: z.string().optional(),
        disabled: z.boolean().optional(),
        columns: z.array(z.string()).optional(),
      })).optional(),
      columns: z.array(z.strictObject({
        key: z.string().min(1),
        label: z.string(),
        description: z.string().optional(),
        disabled: z.boolean().optional(),
      })).optional(),
      rowsSource: z.strictObject({
        resource: z.string().min(1),
        dataProviderName: z.string().optional(),
        meta: unknownRecord.optional(),
        filters: queryPropsSchema.shape.filters,
        keyField: z.string().optional(),
        labelField: z.string().optional(),
        descriptionField: z.string().optional(),
        groupField: z.string().optional(),
        groupLabelField: z.string().optional(),
        columnsField: z.string().optional(),
        pageSize: positiveInt.optional(),
      }).optional(),
      columnsSource: z.strictObject({
        resource: z.string().min(1),
        dataProviderName: z.string().optional(),
        meta: unknownRecord.optional(),
        filters: queryPropsSchema.shape.filters,
        keyField: z.string().optional(),
        labelField: z.string().optional(),
        descriptionField: z.string().optional(),
        pageSize: positiveInt.optional(),
      }).optional(),
      value: z.union([
        z.record(z.string(), z.array(z.string())),
        z.record(z.string(), z.record(z.string(), z.boolean())),
        z.null(),
      ]).optional(),
      valueFormat: z.enum(['list', 'map']).optional(),
      variant: z.enum(['card', 'embedded']).optional(),
      rowHeader: z.string().optional(),
      statusHeader: z.string().optional(),
      actionsHeader: z.string().optional(),
      activeRow: unknownRecord.optional(),
      selectAll: z.boolean().optional(),
      searchable: z.boolean().optional(),
      searchPlaceholder: z.string().optional(),
      collapsible: z.boolean().optional(),
      showSummary: z.boolean().optional(),
      title: z.string().optional(),
      description: z.string().optional(),
      emptyText: z.string().optional(),
      disabled: z.boolean().optional(),
      readonly: z.boolean().optional(),
      invalid: z.boolean().optional(),
      ariaLabel: z.string().optional(),
      checks: uiComponentDefinitions.Select.props.shape.checks,
    }),
    slots: ['rowStatus', 'rowActions'],
    events: ['change'],
    description: 'Two-dimensional grouped checkbox matrix (static or remote `rowsSource` × `columnsSource`) for notification routing rules, permission matrices, or capability toggles. Binds `Record<rowKey, colKey[]>` (`valueFormat: "list"`, default) or `Record<rowKey, Record<colKey, boolean>>` (`"map"`). Supports `slots.rowStatus` (`statusHeader`) and `slots.rowActions` (`actionsHeader`) with bound `activeRow` (same pattern as ListPage/Table).',
  },
}
export const adminActionDefinitions = {
  navigate: {
    params: z.strictObject({ to: z.string(), replace: z.boolean().optional() }),
    description: 'Navigate to an explicit Admin URL.',
  },
  openDrawer: {
    params: z.strictObject({
      /** A drawer the host registered in code. */
      name: z.string().min(1).optional(),
      /** A JSON page to show instead, e.g. `/pages/article-edit.json`; it reads `id` and `params` at `/drawer`. */
      src: z.string().min(1).optional(),
      id: stringOrNumber.optional(),
      /** Values the page reads at `/drawer/params`; they travel in the address, so keep them small. */
      params: unknownRecord.optional(),
      title: z.string().optional(),
      /** `drawer` (default) slides in from the side; `modal` is a centred dialog. */
      mode: z.enum(['drawer', 'modal']).optional(),
      size: z.enum(['sm', 'md', 'lg']).optional(),
    }).refine(value => Boolean(value.name) !== Boolean(value.src), { message: 'Give either `name` or `src`.' }),
    description: 'Open a drawer or modal with a shareable address: a drawer registered by `name`, or any JSON page by `src`, which reads `id` and `params` at `/drawer`. From inside a drawer it opens on top of it (three layers at most).',
  },
  closeDrawer: {
    params: z.strictObject({}),
    description: 'Close the drawer this element is in (and any above it), through the shared leave guard.',
  },
}
export const adminCatalogDefinitions = {
  components: composeDefinitions(
    lumiComponentDefinitions,
    uiComponentDefinitions,
    adminComponentDefinitions,
    { Chart: chartComponentDefinition },
    {
      // Admin connects the UI upload fields to the Lumi upload service.
      Upload: extendUi(uiComponentDefinitions.Upload, { upload: uploadRequestSchema.optional() }),
      ImageGrid: extendUi(uiComponentDefinitions.ImageGrid, { upload: uploadRequestSchema.optional() }),
      RichText: extendUi(uiComponentDefinitions.RichText, { upload: uploadRequestSchema.optional() }),
    },
    {
      // Hierarchical controls may read their nodes from a Lumi `source` resource.
      Tree: extendUi(uiComponentDefinitions.Tree, { source: treeSourceSchema.optional() }),
      TreeSelect: extendUi(uiComponentDefinitions.TreeSelect, { source: treeSourceSchema.optional() }),
      Cascader: extendUi(uiComponentDefinitions.Cascader, { source: treeSourceSchema.optional() }),
      CascaderPanel: extendUi(uiComponentDefinitions.CascaderPanel, { source: treeSourceSchema.optional() }),
    },
    {
      // Choice controls may read, search and page their options from a Lumi `source` resource.
      // A `source` is a resource, or a dictionary by code: `{ "dictionary": "crm.customer_source" }`.
      Select: withOptionalOptions(uiComponentDefinitions.Select, choiceSourceSchema),
      MultiSelect: withOptionalOptions(uiComponentDefinitions.MultiSelect, choiceSourceSchema),
      RadioGroup: withOptionalOptions(uiComponentDefinitions.RadioGroup, dictionarySourceSchema),
      CheckboxGroup: withOptionalOptions(uiComponentDefinitions.CheckboxGroup, dictionarySourceSchema),
      AutoComplete: extendUi(uiComponentDefinitions.AutoComplete, { source: optionsSourceSchema.optional() }),
      Mention: extendUi(uiComponentDefinitions.Mention, { source: optionsSourceSchema.optional() }),
      Transfer: extendUi(uiComponentDefinitions.Transfer, { source: optionsSourceSchema.optional() }),
      // The composer's @ references may search the same resources, one per tab.
      PromptInput: extendUi(uiComponentDefinitions.PromptInput, { mentions: promptMentionsSchema.optional() }),
      // The @ picker searches one resource per tab, keyed by the tab's `value`.
      AgentMentionPicker: extendUi(uiComponentDefinitions.AgentMentionPicker, { sources: z.record(z.string(), optionsSourceSchema).optional() }),
    },
    { override: ['Upload', 'ImageGrid', 'RichText', 'Tree', 'TreeSelect', 'Cascader', 'CascaderPanel', 'Select', 'MultiSelect', 'RadioGroup', 'CheckboxGroup', 'AutoComplete', 'Mention', 'Transfer', 'PromptInput', 'AgentMentionPicker'] },
  ),
  actions: composeDefinitions(lumiActionDefinitions, adminActionDefinitions),
}

// Named here so inferred declarations reference the framework-free UI entry.
export type { FilterOption, TreeNode }
