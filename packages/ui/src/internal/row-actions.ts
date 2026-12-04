import { createContext } from 'react'

/**
 * Where a control is drawn in a table row's actions. `menu` is the row's ⋯
 * menu: there a button is a menu item, icon and label, so every list folds
 * its row actions the same way. `cell` draws them in the cell itself as quiet
 * icon-only squares. Floating panels reset it: a confirm bubble's own buttons
 * are not row actions.
 */
export type RowActionsMode = false | 'cell' | 'menu'

export const RowActionsContext = createContext<RowActionsMode>(false)

/** A row-menu item: the option row, with the icon sized as in other menus. */
export const ROW_MENU_ITEM_CLASS = 'w-full [&_svg]:size-4 [&_svg]:shrink-0'

/** A danger item is red text, not a filled button. */
export const ROW_MENU_DANGER_CLASS = 'text-destructive hover:bg-destructive/10 hover:text-destructive'
