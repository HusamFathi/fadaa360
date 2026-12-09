import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, ExternalLink, FileText, X } from 'lucide-react'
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
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { type AdminOrg, attachedDocs, docPath, openDocument, reviewOrg } from '@/lib/adminOrgs'
import { formatDate, formatDateTime } from '@/lib/format'
import { DOC_SLOTS, type OrgStatus, REQUIRED_DOCS } from '@/lib/orgs'

const ORG_STATUS_VARIANT: Record<OrgStatus, 'secondary' | 'default' | 'destructive'> = {
  pending: 'secondary',
  verified: 'default',
  rejected: 'destructive',
}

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
      <dd className="text-sm break-words">{value || '—'}</dd>
    </div>
  )
}

const MIN_REASON = 3

// One organization: what it submitted, its papers and members, and the decision
export function OrgReviewSheet({ org, onClose }: { org: AdminOrg | null; onClose: () => void }) {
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

  const missing = org?.org_type ? REQUIRED_DOCS[org.org_type].filter((slot) => !docPath(org, slot)) : []
  const reasonOk = reason.trim().length >= MIN_REASON

  return (
    <>
      <Sheet open={!!org} onOpenChange={(isOpen) => !isOpen && close()}>
        <SheetContent side={lang === 'ar' ? 'left' : 'right'} className="w-full overflow-y-auto sm:max-w-lg">
          {org && (
            <>
              <SheetHeader>
                <div className="pe-8">
                  <SheetTitle>{org.name}</SheetTitle>
                  <SheetDescription className="flex flex-wrap items-center gap-2">
                    <Badge variant={ORG_STATUS_VARIANT[org.status]}>{t(`admin.orgs.tabs.${org.status}`)}</Badge>
                    <span>{t('admin.orgs.sheet.submittedOn', { date: formatDate(org.created_at, lang) })}</span>
                  </SheetDescription>
                </div>
              </SheetHeader>

              <div className="space-y-5 px-4 pb-6">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{t(error)}</AlertDescription>
                  </Alert>
                )}

                <dl className="grid grid-cols-2 gap-3">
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

                <Separator />

                <Section title={t('admin.orgs.submittedBy')}>
                  {org.creator ? (
                    <p className="text-sm">
                      {org.creator.full_name}
                      {org.creator.phone && (
                        <span dir="ltr" className="ms-2 text-muted-foreground">
                          {org.creator.phone}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">—</p>
                  )}
                </Section>

                <Section title={t('admin.orgs.sheet.documents')}>
                  {attachedDocs(org).length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.noDocuments')}</p>
                  ) : (
                    <ul className="space-y-2">
                      {DOC_SLOTS.map((slot) => {
                        const path = docPath(org, slot)
                        if (!path) return null
                        return (
                          <li key={slot}>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full justify-start"
                              disabled={open.isPending}
                              onClick={() => open.mutate(path)}
                            >
                              <FileText />
                              <span className="flex-1 text-start">{t(`user.org.docs.${slot}`)}</span>
                              <ExternalLink className="rtl:-scale-x-100" />
                            </Button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {missing.length > 0 && (
                    <p className="text-sm text-destructive">
                      {t('admin.orgs.sheet.missing', {
                        docs: missing.map((slot) => t(`user.org.docs.${slot}`)).join('، '),
                      })}
                    </p>
                  )}
                </Section>

                <Section title={t('admin.orgs.members')}>
                  {org.org_members.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.noMembers')}</p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {org.org_members.map((m) => (
                        <li key={m.profile_id} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                          <span>{m.profiles?.full_name ?? '—'}</span>
                          <span className="flex gap-1">
                            <Badge variant="secondary">{t(`user.org.role.${m.role}`)}</Badge>
                            {m.status === 'invited' && <Badge variant="outline">{t('admin.orgs.sheet.invited')}</Badge>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>

                <Separator />

                {org.status === 'pending' ? (
                  <Section title={t('admin.orgs.sheet.decision')}>
                    <p className="text-sm text-muted-foreground">{t('admin.orgs.sheet.decisionHelp')}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => setConfirmApprove(true)}>
                        <Check />
                        {t('admin.orgs.approve')}
                      </Button>
                      <Button variant="outline" onClick={() => setRejecting(true)}>
                        <X />
                        {t('admin.orgs.reject')}
                      </Button>
                    </div>
                  </Section>
                ) : (
                  <Section title={t('admin.orgs.sheet.decision')}>
                    <p className="text-sm">
                      {t(`admin.orgs.sheet.decidedBy.${org.status}`, {
                        name: org.reviewer?.full_name ?? t('admin.overview.system'),
                        date: org.reviewed_at ? formatDateTime(org.reviewed_at, lang) : '—',
                      })}
                    </p>
                    {org.status === 'rejected' && (
                      <p className="rounded-lg border bg-muted/50 p-3 text-sm">
                        <span className="block text-xs text-muted-foreground">{t('admin.orgs.sheet.reason')}</span>
                        {org.rejection_reason ?? t('admin.orgs.sheet.noReason')}
                      </p>
                    )}
                  </Section>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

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
