import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { activityText } from '@/components/admin/activity'
import { UserStatusBadge } from '@/components/admin/UserStatusBadge'
import { UserActionsMenu } from '@/components/admin/UserActionsMenu'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDateTime, formatNumber, initials } from '@/lib/format'
import { loadUserDetail, type UserAction, type UserDetail, type UserRow } from '@/lib/users'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value || '—'}</dd>
    </div>
  )
}

// One person: details, organizations, registrations, bookings, consent and what admins did to the record
export function UserSheet({
  user,
  onClose,
  onAction,
}: {
  user: UserRow | null
  onClose: () => void
  onAction: (user: UserRow, action: UserAction) => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const detail = useQuery({
    queryKey: ['user_detail', user?.id],
    queryFn: () => loadUserDetail(user!.id),
    enabled: !!user,
  })

  const checkedIn = (r: UserDetail['registrations'][number]) =>
    Array.isArray(r.check_ins) ? r.check_ins.length > 0 : !!r.check_ins

  return (
    <Sheet open={!!user} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side={lang === 'ar' ? 'left' : 'right'} className="w-full overflow-y-auto sm:max-w-lg">
        {user && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3 pe-8">
                <Avatar className="size-12">
                  <AvatarFallback>{initials(user.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="truncate">{user.full_name}</SheetTitle>
                  <SheetDescription className="flex flex-wrap items-center gap-2">
                    <UserStatusBadge user={user} />
                    <span>{t('admin.users.joined', { date: formatDate(user.created_at, lang) })}</span>
                  </SheetDescription>
                </div>
                <UserActionsMenu user={user} onAction={(a) => onAction(user, a)} />
              </div>
            </SheetHeader>

            <div className="space-y-5 px-4 pb-6">
              <dl className="grid grid-cols-2 gap-3">
                <Field label={t('admin.users.phone')} value={user.phone && <span dir="ltr">{user.phone}</span>} />
                <Field label={t('admin.login.email')} value={user.email && <span dir="ltr">{user.email}</span>} />
                <Field
                  label={t('admin.users.genderLabel')}
                  value={user.gender && t(`admin.users.gender.${user.gender}`)}
                />
                <Field label={t('admin.users.ageGroup')} value={user.age_group} />
                <Field label={t('admin.users.city')} value={user.city} />
                <Field
                  label={t('admin.users.account')}
                  value={user.auth_user_id ? t('admin.users.hasAccount') : t('admin.users.noAccount')}
                />
              </dl>

              <Separator />

              <Section title={t('admin.users.orgs')}>
                {user.org_members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('admin.users.noOrgs')}</p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {user.org_members.map((m, i) => (
                      <li key={m.organizations?.id ?? i}>
                        <Badge variant="secondary">
                          {m.organizations?.name} · {t(`admin.users.orgRole.${m.role}`)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              {detail.isLoading && <Skeleton className="h-32 w-full" />}
              {detail.isError && (
                <Alert variant="destructive">
                  <AlertDescription>{t('admin.users.detailError')}</AlertDescription>
                </Alert>
              )}

              {detail.data && (
                <>
                  <Section title={t('admin.users.registrations')}>
                    {detail.data.registrations.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('admin.users.noRegistrations')}</p>
                    ) : (
                      <ul className="divide-y rounded-lg border">
                        {detail.data.registrations.map((r) => (
                          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                            <span>
                              {r.sessions?.programs?.name ?? '—'}
                              {r.sessions?.title ? ` · ${r.sessions.title}` : ''}
                              {r.sessions && (
                                <span className="block text-xs text-muted-foreground">
                                  {formatDateTime(r.sessions.starts_at, lang)}
                                </span>
                              )}
                            </span>
                            <span className="flex gap-1">
                              <Badge variant="outline">
                                {t(`admin.users.regStatus.${r.status}`, { defaultValue: r.status })}
                              </Badge>
                              {checkedIn(r) && <Badge variant="secondary">{t('admin.users.checkedIn')}</Badge>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>

                  <Section title={t('admin.users.bookings')}>
                    {detail.data.bookings.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('admin.users.noBookings')}</p>
                    ) : (
                      <ul className="divide-y rounded-lg border">
                        {detail.data.bookings.map((b) => (
                          <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                            <span>
                              {b.spaces?.name ?? '—'}
                              <span className="block text-xs text-muted-foreground">
                                {formatDateTime(b.starts_at, lang)} · {formatNumber(Number(b.total_amount), lang)}{' '}
                                {t('admin.spaces.currencyShort')}
                              </span>
                            </span>
                            <Badge variant="outline">
                              {t(`admin.overview.bookingStatus.${b.status}`, { defaultValue: b.status })}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>

                  <Section title={t('admin.users.consent')}>
                    {detail.data.consents.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('admin.users.noConsent')}</p>
                    ) : (
                      <ul className="space-y-1 text-sm">
                        {detail.data.consents.map((c) => (
                          <li key={c.id} className="flex justify-between gap-2">
                            <span>
                              {t('admin.users.consentVersion', { version: c.text_version })} · {c.channel}
                            </span>
                            <span className="text-muted-foreground">{formatDate(c.given_at, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>

                  <Section title={t('admin.users.history')}>
                    {detail.data.history.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('admin.users.noHistory')}</p>
                    ) : (
                      <ul className="space-y-1 text-sm">
                        {detail.data.history.map((h) => (
                          <li key={h.id} className="flex flex-wrap justify-between gap-x-3">
                            <span>
                              <span className="font-medium">{h.actor ?? t('admin.overview.system')}</span>{' '}
                              <span className="text-muted-foreground">{activityText(t, h.action, 'profiles')}</span>
                            </span>
                            <time dateTime={h.at} className="text-muted-foreground tabular-nums">
                              {formatDateTime(h.at, lang)}
                            </time>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
