import { columnOrderingFeature, columnVisibilityFeature, createExpandedRowModel, rowExpandingFeature, rowSelectionFeature, rowSortingFeature, tableFeatures } from '@tanstack/react-table'

/**
 * Keep the adapter's table engine intentionally small. Filtering and pagination
 * remain server-owned through Lumi's data hooks, so registering those features
 * here would create a second, conflicting source of truth. Expanding is view
 * state only: it flattens a tree table's open sub-rows into the rows shown.
 */
export const lumiDataTableFeatures = tableFeatures({
  columnOrderingFeature,
  columnVisibilityFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
})

export type LumiDataTableFeatures = typeof lumiDataTableFeatures
