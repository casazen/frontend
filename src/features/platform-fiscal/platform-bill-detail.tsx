import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FilePenLine, Hand, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { platformFiscalApi as api, type PlatformBill, type PlatformScope } from '@/api/platform-fiscal.api';
import { ErrorState } from '@/components/shared/error-state';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InvoicePreservation, IssuanceNotice, PlatformIssuanceActions } from '@/features/admin/components/platform-issuance-actions';
import { PlatformPanelActions, type PanelAction } from '@/features/admin/components/platform-panel-actions';
import { SdiActionDialog } from '@/features/admin/components/sdi-action-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { saveBlobAs } from '@/lib/file-download';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { billMoney } from './bill-money';

const dateAndTime = { dateStyle: 'short', timeStyle: 'short' } as const;

export function PilotPreview({ bill }: { bill: PlatformBill }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-1 text-sm">
      <strong>{t('platformFiscal.pilotTitle')}</strong>
      <p>{bill.party} · {formatRomeDateTime(bill.createdAt, i18n.language, { dateStyle: 'medium' })}</p>
      {bill.pilotListAmount != null && (
        <p>{t('platformFiscal.pilotDiscount', { amount: billMoney(bill.pilotListAmount, bill.currency, i18n.language) })}</p>
      )}
      <p className="font-semibold">{t('platformFiscal.pilotTotal', { amount: billMoney(bill.total, bill.currency, i18n.language) })}</p>
      <p className="text-muted-foreground">{t('platformFiscal.pilotNote')}</p>
    </div>
  );
}

export function SaveXml({ scope, id, revision }: { scope: PlatformScope; id: string; revision?: number }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: () => api.xml(scope, id, revision),
    onSuccess: (file) => saveBlobAs(file, 'fattura-' + id + (revision ? '-v' + revision : '') + '.xml'),
  });
  return (
    <span>
      <Button variant="outline" size="sm" loading={download.isPending} disabled={download.isPending} onClick={() => download.mutate()}>
        {download.isPending ? null : <Download className="size-4" aria-hidden="true" />}
        {t('platformFiscal.xml')}
      </Button>
      {download.isError && <small role="alert">{t('platformFiscal.error')}</small>}
    </span>
  );
}

/** Net, VAT and total, the last one over a line. */
export function PanelAmounts({ net, vat, total }: { net: ReactNode; vat: ReactNode; total: ReactNode }) {
  const { t } = useTranslation();
  const row = 'flex justify-between gap-4';
  return (
    <dl className="space-y-1.5 text-sm tabular-nums">
      <div className={row}><dt className="text-muted-foreground">{t('admin.billing.net')}</dt><dd>{net}</dd></div>
      <div className={row}><dt className="text-muted-foreground">{t('admin.billing.vat')}</dt><dd>{vat}</dd></div>
      <div className={cn(row, 'border-t pt-1.5 font-semibold')}><dt>{t('admin.billing.total')}</dt><dd>{total}</dd></div>
    </dl>
  );
}

function BillCorrection({ onSubmit, pending }: { onSubmit: (code: string, vatNumber: string, fiscalCode: string) => void; pending: boolean }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [fiscalCode, setFiscalCode] = useState('');
  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      onSubmit(code.trim().toUpperCase(), vatNumber.trim(), fiscalCode.trim());
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('platformFiscal.code')}>
          <Input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} pattern="[A-Z0-9]{7}" maxLength={7} autoComplete="off" />
        </Field>
        <Field label={t('platformFiscal.vatNumber')}>
          <Input value={vatNumber} onChange={(event) => setVatNumber(event.target.value.toUpperCase())} pattern="(IT)?[0-9]{11}" maxLength={13} autoComplete="off" />
        </Field>
        <Field label={t('platformFiscal.fiscalCode')} className="sm:col-span-2">
          <Input value={fiscalCode} onChange={(event) => setFiscalCode(event.target.value.toUpperCase())} pattern="([0-9]{11}|[A-Z0-9]{16})" maxLength={16} autoComplete="off" />
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">{t('platformFiscal.sameNumber')}</p>
      <Button type="submit" size="sm" variant="ink" className="max-md:w-full" disabled={pending || !(code || fiscalCode || vatNumber)}>
        {t('platformFiscal.resend')}
      </Button>
    </form>
  );
}

interface DetailProps {
  id: string;
  footerSlot?: HTMLElement | null;
  /** The record of «Fatture» puts its own facts around the same amounts and actions. */
  facts?: readonly (readonly [string, ReactNode])[];
  notice?: ReactNode;
  children?: ReactNode;
}

export function PlatformFiscalDetail({ id, footerSlot, facts, notice, children }: DetailProps) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const [manual, setManual] = useState(false);
  const { flags } = useFeatureFlags();
  const detail = useQuery({
    queryKey: ['platform-fiscal', 'detail', id],
    queryFn: () => api.detail(id),
    refetchInterval: 15000,
    gcTime: 0,
  });
  const action = useMutation({
    mutationFn: ({ op, code = '', vatNumber = '', fiscalCode = '' }: { op: 'claim' | 'correct' | 'retry'; code?: string; vatNumber?: string; fiscalCode?: string }) =>
      api.action(id, op, code, vatNumber, fiscalCode),
    onSuccess: () => Promise.all([
      cache.invalidateQueries({ queryKey: ['platform-fiscal'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] }),
      cache.invalidateQueries({ queryKey: ['admin', 'overview'] }),
    ]),
  });
  if (detail.isLoading) return <p role="status" className="text-sm">{t('platformFiscal.loading')}</p>;
  if (!detail.data) return <ErrorState title={t('platformFiscal.error')} onRetry={() => void detail.refetch()} />;

  const { invoice: doc, attempts, movements, assignedToMe } = detail.data;
  if (doc.status === 'pilot_preview') return <PilotPreview bill={doc} />;
  const issuing = flags.platformFiscalAutomation || doc.hasDraft;
  const rejected = doc.status === 'rejected';
  const awaiting = doc.commissionAmount != null && !doc.total && ['review', 'queued'].includes(doc.status);
  const money = (value: number) => billMoney(value, doc.currency, i18n.language);
  const problem = doc.problem && t(
    [`platformFiscal.problems.${doc.problem}`, `admin.billing.tax.${doc.problem}`, `admin.fiscalSettings.results.${doc.problem}`],
    { defaultValue: doc.problem },
  );
  const manualAction: PanelAction[] = doc.automated === false && !doc.hasDraft && !doc.number && !doc.dispatchState && !attempts.length
    && ['manual_required', 'pending', 'failed'].includes(doc.status)
    ? [{ id: 'manual', icon: FilePenLine, label: `${t('admin.billing.manual')}…`, onSelect: () => setManual(true) }] : [];
  const old: PanelAction[] = issuing ? [] : [
    ...(rejected && !doc.assigned ? [{ id: 'claim', icon: Hand, label: t('platformFiscal.claim'), pending: action.isPending, onSelect: () => action.mutate({ op: 'claim' }) }] : []),
    ...(doc.automated && ['review', 'failed'].includes(doc.status) ? [{ id: 'retry', icon: RotateCw, label: t('platformFiscal.retry'), pending: action.isPending, onSelect: () => action.mutate({ op: 'retry' }) }] : []),
    ...manualAction,
  ];
  const actions = (
    <>
      {issuing
        ? <PlatformIssuanceActions invoice={doc} extra={manualAction} footerSlot={footerSlot} />
        : <PlatformPanelActions main={old[0]} more={old.slice(1)} footerSlot={footerSlot} />}
      {!issuing && rejected && doc.assigned && (assignedToMe
        ? <BillCorrection key={attempts.length} pending={action.isPending}
            onSubmit={(code, vatNumber, fiscalCode) => action.mutate({ op: 'correct', code, vatNumber, fiscalCode })} />
        : <p className="text-sm">{t('platformFiscal.assigned')}</p>)}
      {action.isError && <Alert variant="danger">{t('platformFiscal.actionError')}</Alert>}
    </>
  );
  const correcting = rejected && !facts;
  // The notice of a rejection already carries the code: the record adds only what the code means.
  const reasonAsFact = Boolean(facts && issuing && rejected && problem && problem !== doc.problem);

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {detail.isError && <Alert variant="warning">{t('platformFiscal.error')}</Alert>}
      <PanelSection title={t(facts ? 'admin.billing.sdiStatus' : 'platformFiscal.amounts')}>
        {issuing && !correcting && <IssuanceNotice invoice={doc} />}
        {notice}
        {facts && (facts.length > 0 || reasonAsFact) && <PanelFacts items={reasonAsFact ? [[t('platformFiscal.problem'), problem], ...facts] : facts} />}
        {awaiting ? <p className="text-sm">{t('admin.billing.pendingTotal')}</p>
          : <PanelAmounts net={money(doc.net)} vat={money(doc.vat)} total={money(doc.total)} />}
        {!facts && doc.origin && <PanelFacts items={[[t('platformFiscal.origin'), doc.origin]]} />}
        {problem && !(facts && issuing && rejected) && (
          <Alert variant={rejected || doc.status === 'failed' ? 'danger' : 'warning'}>{t('platformFiscal.problem')} · {problem}</Alert>
        )}
        {!issuing && doc.status === 'delivered' && doc.sdiPreservationReceipt?.trim() && doc.sdiPreservedAt && (
          <p className="text-sm">
            {t('eInvoice.receipt', { receipt: doc.sdiPreservationReceipt })} · {formatRomeDateTime(doc.sdiPreservedAt, i18n.language, dateAndTime)}
          </p>
        )}
        {!correcting && actions}
      </PanelSection>
      {correcting && (
        <PanelSection title={t('platformFiscal.correction')}>
          {issuing && <p className="text-sm text-muted-foreground">{t('admin.billing.outcome.rejected')}</p>}
          {actions}
        </PanelSection>
      )}
      {children}
      {movements.length > 0 && (
        <PanelSection title={t('platformFiscal.movements')}>
          <ul role="list" className="space-y-2.5 text-sm">
            {movements.map((movement, index) => (
              <li key={index} className="flex items-center gap-3">
                <span className="size-2 shrink-0 rounded-full bg-success-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1">{formatStayDate(movement.date, i18n.language)} · {t('platformFiscal.sources.' + movement.source)} · {movement.reference}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{billMoney(movement.commissionCents / 100, movement.currency, i18n.language)}</span>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      {attempts.length > 0 && (
        <PanelSection title={t('platformFiscal.history')}>
          <ul role="list" className="space-y-3 text-sm">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className={cn('size-2 shrink-0 rounded-full', attempt.status === 'rejected' || attempt.status === 'failed' ? 'bg-danger-foreground' : attempt.status === 'delivered' ? 'bg-success-foreground' : 'bg-info-foreground')} aria-hidden="true" />
                <span className="min-w-0 flex-1 basis-56">
                  <strong className="font-semibold">{t('platformFiscal.version', { revision: attempt.revision })}</strong>
                  {' · '}{[
                    t(doc.approvedSandbox && attempt.status === 'delivered' ? 'admin.billing.status.simulated' : 'platformFiscal.states.' + attempt.status),
                    t('platformFiscal.prepared', { time: formatRomeDateTime(attempt.createdAt, i18n.language, dateAndTime) }),
                    attempt.submittedAt && t('platformFiscal.sent', { time: formatRomeDateTime(attempt.submittedAt, i18n.language, dateAndTime) }),
                    attempt.transmissionId,
                    attempt.errorCode,
                    attempt.outcomeAt && formatRomeDateTime(attempt.outcomeAt, i18n.language, dateAndTime),
                  ].filter(Boolean).join(' · ')}
                </span>
                <SaveXml scope="staff" id={id} revision={attempt.revision} />
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      {issuing && <InvoicePreservation invoice={doc} />}
      {manual && manualAction.length > 0 && (
        <SdiActionDialog
          invoiceId={id}
          description={[doc.party, doc.number || doc.origin, money(doc.total)].filter(Boolean).join(' · ')}
          action="manual"
          onClose={() => setManual(false)}
        />
      )}
    </div>
  );
}
