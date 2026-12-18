import type { ReactElement } from 'react'
import { LumiMenu, useUiText } from '@duxweb/lumi-ui'

/** Hosts provide permitted commands only. The collection owns their presentation. */
export interface CollectionAction {
  key: string
  label: string
  icon: string
  disabled?: boolean
  danger?: boolean
  onSelect: () => void
}

export function CollectionMenu({ title, actions, inline }: { title: string, actions?: readonly CollectionAction[], inline?: boolean }): ReactElement | null {
  const { t } = useUiText()
  if (!actions?.length)
    return null
  const more = t('lumi.list.moreActions', 'More actions')
  return (
    <LumiMenu
      label={title ? `${more}: ${title}` : more}
      icon="more-horizontal"
      shape="square"
      appearance={inline ? 'ghost' : 'outline'}
      className="lumi-collection-menu"
      align="end"
      items={actions.map(({ key, label, icon, disabled, danger }) => ({
        key,
        label,
        icon,
        disabled,
        tone: danger ? 'danger' : undefined,
        separatorBefore: danger,
      }))}
      onSelect={key => actions.find(action => action.key === key && !action.disabled)?.onSelect()}
    />
  )
}

export function CollectionStatus({ label, active }: { label: string, active: boolean }): ReactElement {
  return (
    <span className="lumi-collection-status" data-active={active ? '' : undefined} title={label}>
      <span>{label}</span>
    </span>
  )
}
