import type { TFunction } from 'i18next'

// One readable line for an audit_log row, for example "Changed space"
export function activityText(t: TFunction, action: string, entity: string) {
  if (action === 'insert' || action === 'update' || action === 'delete') {
    return t(`admin.overview.did.${action}`, {
      entity: t(`admin.overview.entities.${entity}`, { defaultValue: entity }),
    })
  }
  return t(`admin.overview.did.${action}`, { defaultValue: action })
}
