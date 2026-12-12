import { z } from 'zod'
import { validColumnGroups } from './chart-columns.js'

export const chartComponentDefinition = {
  props: z.strictObject({
    type: z.enum(['area', 'line', 'bar', 'column', 'donut']),
    points: z.array(z.strictObject({ label: z.string(), value: z.number(), series: z.string().optional() })),
    ariaLabel: z.string(),
    valueFormat: z.enum(['number', 'currency']).optional(),
    locale: z.string().optional(),
    currency: z.string().optional(),
    precision: z.number().int().min(0).max(20).optional(),
    height: z.union([z.number().positive(), z.literal('auto')]).optional(),
    showLegend: z.boolean().optional(),
    color: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
    dataLabel: z.string().optional(),
    emptyLabel: z.string().optional(),
    errorLabel: z.string().optional(),
  }).refine(props => props.type !== 'column' || validColumnGroups(props.points), {
    path: ['points'],
    message: 'Use distinct series per column label.',
  }),
  slots: [],
  events: [],
  description: 'Use bar for horizontal amounts and column for vertical groups by label and series.',
}
export type LumiChartProps = z.input<typeof chartComponentDefinition.props>
export type LumiChartPoint = LumiChartProps['points'][number]
