import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Check, CircleAlert, CircleCheck, ExternalLink, FileText, UserRound, Users, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { type AdminOrg, docPath, openDocument, reviewOrg } from '@/lib/adminOrgs'
import { formatDate, formatDateTime } from '@/lib/format'
import { DOC_SLOTS, type OrgStatus, REQUIRED_DOCS } from '@/lib/orgs'

const ORG_STATUS_VARIANT: Record<OrgStatus, 'secondary' | 'default' | 'destructive'> = {
  pending: 'secondary',
  verified: 'default',
  rejected: 'destructive',
}

// A titled block of the review, so the admin can scan it top to bottom
function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Building2
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-muted-foreground" />
        {title}
      </h3>
      {children}
    </section>
  )
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{value || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
}

const MIN_REASON = 3

// One organization: what it submitted, its papers and members, and the decision.
// A centered dialog: the details scroll, the decision stays visible at the bottom.
export function OrgReviewDialog({ org, onClose }: { org: AdminOrg | null; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const queryClient = useQueryClient()

  const [confirmApprove, setConfirmApprove] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const decide = useMutation({
    mutationFn: ({ approve }: { approve: boolean }) => reviewOrg(org!.id, approve, approve ? undefined : reason),
    onSuccess: (res, { approve }) => {
      setConfirmApprove(false)
      setRejecting(false)
      if (res.error) return setError(`admin.orgs.error.${res.error}`)
      toast.success(t(approve ? 'admin.orgs.done.approve' : 'admin.orgs.done.reject', { name: org!.name }))
      setReason('')
      void queryClient.invalidateQueries({ queryKey: ['admin-orgs'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-org-counts'] })
      void queryClient.invalidateQueries({ queryKey: ['admin_overview'] })
      onClose()
    },
    onError: () => {
      setConfirmApprove(false)
      setRejecting(false)
      setError('admin.orgs.error.unknown')
    },
  })

  const open = useMutation({
    mutationFn: (path: string) => openDocument(path),
    onSuccess: (ok) => setError(ok ? null : 'admin.orgs.error.document'),
    onError: () => setError('admin.orgs.error.document'),
  })

  function close() {
    setError(null)
    setReason('')
    onClose()
  }

  const required = org?.org_type ? REQUIRED_DOCS[org.org_type] : []
  // Every required paper (attached or not), then any optional paper that was attached
  const rows = org ? DOC_SLOTS.filter((slot) => required.includes(slot) || !!docPath(org, slot)) : []
  const missing = org ? required.filter((slot) => !docPath(org, slot)) : []
  const reasonOk = reason.trim().length >= MIN_REASON

  return (
    <>
      <Dialog open={!!org} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent className="flex max-h-[90svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          {org && (
            <>
              <DialogHeader className="border-b px-6 pt-6 pb-4">
                <div className="pe-8">
                  <DialogTitle className="text-lg leading-snug">{org.name}</DialogTitle>
                  <DialogDescription className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant={ORG_STATUS_VARIANT[org.status]}>{t(`admin.orgs.tabs.${org.status}`)}</Badge>
                    <span>{t('admin.orgs.sheet.submittedOn', { date: formatDate(org.created_at, lang) })}</span>
                  </DialogDescription>
                </div>
              </DialogHeader>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{t(error)}</AlertDescription>
                  </Alert>
                )}

                <Section icon={Building2} title={t('admin.orgs.sheet.details')}>
                  <dl className="grid gap-x-6 gap-y-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2">
                    <Field label={t('admin.orgs.type')} value={org.org_type && t(`user.org.types.${org.org_type}`)} />
                    <Field
                      label={t('admin.orgs.industry')}
                      value={org.industry && t(`user.org.industries.${org.industry}`, { defaultValue: org.industry })}
                    />
                    <Field
                      label={t('admin.orgs.sheet.location')}
                      value={[
                        org.city && t(`user.cities.${org.city}`, { defaultValue: org.city }),
                        org.address && t(`user.org.areas.${org.address}`, { defaultValue: org.address }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    />
                    <Field
                      label={t('admin.orgs.sheet.website')}
                      value={org.website && <span dir="ltr">{org.website}</span>}
                    />
                    <Field
                      label={t('admin.orgs.sheet.phone')}
                      value={org.contact_phone && <span dir="ltr">{org.contact_phone}</span>}
                    />
                    <Field
                      label={t('admin.orgs.sheet.email')}
                      value={org.contact_email && <span dir="ltr">{org.contact_email}</span>}
                    />
                  </dl>
                </Section>

                <Section icon={FileText} title={t('admin.orgs.sheet.documents')}>
                  {/* The first thing to know before deciding: is the file complete? */}
                  {org.status === 'pending' && (
                    <p
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                        missing.length === 0 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {missing.length === 0 ? (
                        <CircleCheck className="size-4 shrink-0" />
                      ) : (
                        <CircleAlert className="size-4 shrink-0" />
                      )}
                      {missing.length === 0
                        ? t('admin.orgs.sheet.allDocs')
                        : t('admin.orgs.sheet.missing', {
                            docs: missing.map((slot) => t(`user.org.docs.${slot}`)).join('، '),
                          })}
                    </p>
                  )}
                  {rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.noDocuments')}</p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {rows.map((slot) => {
                        const path = docPath(org, slot)
                        return (
                          <li key={slot} className="flex flex-wrap items-center gap-3 p-3">
                            {path ? (
                              <CircleCheck className="size-5 shrink-0 text-success" />
                            ) : (
                              <CircleAlert className="size-5 shrink-0 text-destructive" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium">{t(`user.org.docs.${slot}`)}</p>
                              <p className={`text-xs ${path ? 'text-muted-foreground' : 'text-destructive'}`}>
                                {path ? t('admin.orgs.sheet.attached') : t('admin.orgs.sheet.notAttached')}
                                {required.includes(slot) && ` · ${t('admin.orgs.sheet.required')}`}
                              </p>
                            </div>
                            {path && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={open.isPending}
                                onClick={() => open.mutate(path)}
                              >
                                {t('admin.orgs.sheet.view')}
                                <ExternalLink className="rtl:-scale-x-100" />
                              </Button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </Section>

                <div className="grid gap-6 sm:grid-cols-2">
                  <Section icon={UserRound} title={t('admin.orgs.submittedBy')}>
                    {org.creator ? (
                      <div className="rounded-lg border p-3 text-sm">
                        <p className="font-medium">{org.creator.full_name}</p>
                        {org.creator.phone && (
                          <p dir="ltr" className="text-start text-muted-foreground">
                            {org.creator.phone}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </Section>

                  <Section icon={Users} title={t('admin.orgs.members')}>
                    {org.org_members.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.noMembers')}</p>
                    ) : (
                      <ul className="divide-y rounded-lg border">
                        {org.org_members.map((m) => (
                          <li
                            key={m.profile_id}
                            className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                          >
                            <span className="font-medium">{m.profiles?.full_name ?? '—'}</span>
                            <span className="flex gap-1">
                              <Badge variant="secondary">{t(`user.org.role.${m.role}`)}</Badge>
                              {m.status === 'invited' && (
                                <Badge variant="outline">{t('admin.orgs.sheet.invited')}</Badge>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>
                </div>
              </div>

              {/* The decision stays in view while the details scroll */}
              {org.status === 'pending' ? (
                <div className="space-y-3 border-t bg-muted/50 px-6 py-4">
                  <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.decisionHelp')}</p>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button variant="outline" onClick={() => setRejecting(true)}>
                      <X />
                      {t('admin.orgs.reject')}
                    </Button>
                    <Button onClick={() => setConfirmApprove(true)}>
                      <Check />
                      {t('admin.orgs.approve')}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 border-t bg-muted/50 px-6 py-4 text-sm">
                  <p className="font-medium">
                    {t(`admin.orgs.sheet.decidedBy.${org.status}`, {
                      name: org.reviewer?.full_name ?? t('admin.overview.system'),
                      date: org.reviewed_at ? formatDateTime(org.reviewed_at, lang) : '—',
                    })}
                  </p>
                  {org.status === 'rejected' && (
                    <p className="rounded-lg border bg-background p-3">
                      <span className="block text-xs text-muted-foreground">{t('admin.orgs.sheet.reason')}</span>
                      {org.rejection_reason ?? t('admin.orgs.sheet.noReason')}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Accept: one question first */}
      <AlertDialog open={confirmApprove} onOpenChange={setConfirmApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.orgs.confirmApprove.title', { name: org?.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t('admin.orgs.confirmApprove.help')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.staff.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={decide.isPending}
              onClick={(e) => {
                e.preventDefault()
                decide.mutate({ approve: true })
              }}
            >
              {decide.isPending ? t('admin.staff.creating') : t('admin.orgs.approve')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject: a reason is needed, the owner will read it */}
      <Dialog
        open={rejecting}
        onOpenChange={(isOpen) => {
          setRejecting(isOpen)
          if (!isOpen) setReason('')
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.orgs.rejectDialog.title', { name: org?.name })}</DialogTitle>
            <DialogDescription>{t('admin.orgs.rejectDialog.help')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">{t('admin.orgs.rejectDialog.reasonLabel')}</Label>
            <Textarea
              id="reject-reason"
              rows={4}
              maxLength={500}
              value={reason}
              placeholder={t('admin.orgs.rejectDialog.reasonPlaceholder')}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(false)}>
              {t('admin.staff.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={!reasonOk || decide.isPending}
              onClick={() => decide.mutate({ approve: false })}
            >
              {decide.isPending ? t('admin.staff.creating') : t('admin.orgs.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
