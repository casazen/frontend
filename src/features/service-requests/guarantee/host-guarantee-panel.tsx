import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { COMPLAINT_REASONS } from '@/api/public-supplier-booking.api';
import type { HostServicePayment, HostServiceProblem, ServiceRentalContext } from '@/api/service-guarantee.api';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Fact, Facts } from '@/features/bookings/components/booking-facts';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { formatRomeDateTime } from '@/lib/stay-dates';
import {
  useConfirmHostServiceOk,
  useHostServicePayment,
  useHostServiceProblem,
  useReportHostServiceProblem,
  useWithdrawHostServiceProblem,
} from '@/queries/use-service-guarantee';
import type { ServiceRequest } from '@/types/service-request';

const TEXT_MAX = 1000;
const OPEN_PROBLEM: ReadonlySet<HostServiceProblem['status']> = new Set(['AwaitingSupplier', 'AwaitingDecision']);

interface HostGuaranteePanelProps {
  context: ServiceRentalContext;
  request: ServiceRequest;
  canAct: boolean;
}

/**
 * CasaZen's guarantee on a job of a marketplace supplier, as the host sees it: what it paid and the guarantee in it, until when CasaZen holds the
 * money, and «Tutto a posto» or «Segnala un problema» while that time runs. A dispute gives back at most the supplier's price: CasaZen keeps the
 * guarantee. Nothing shows for a job with no payment inside CasaZen.
 */
export function HostGuaranteePanel({ context, request, canAct }: HostGuaranteePanelProps) {
  const { t, i18n } = useTranslation();
  const settled = request.status === 'Completato' || request.status === 'Pagato';
  const payment = useHostServicePayment(context, request.id, settled).data ?? null;
  const problem = useHostServiceProblem(context, request.id, settled && payment !== null).data ?? null;
  const confirm = useConfirmHostServiceOk(context, request.id);
  const report = useReportHostServiceProblem(context, request.id);
  const withdraw = useWithdrawHostServiceProblem(context, request.id);
  const [dialog, setDialog] = useState<'confirm' | 'report' | null>(null);

  if (!payment || (!payment.guaranteed && !problem && !payment.canReportProblem)) return null;

  const money = (cents: number) => formatMoney(cents, i18n.language, request.price?.currency);
  const until = payment.releaseAt ? formatRomeDateTime(payment.releaseAt, i18n.language) : null;
  const mayAct = canAct && (payment.canConfirmOk || payment.canReportProblem);
  const busy = confirm.isPending || report.isPending || withdraw.isPending;

  return (
    <PlainSection
      title={t('serviceGuarantee.title')}
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
      data-testid="host-guarantee-panel"
      data-payment={payment.status}
    >
      <div className="space-y-4">
        <Facts>
          <Fact label={t('serviceGuarantee.total')}>{money(payment.amountCents)}</Fact>
          {payment.guaranteed ? <Fact label={t('serviceGuarantee.guarantee')}>{money(payment.guaranteeCents)}</Fact> : null}
          {payment.refundedCents > 0 ? <Fact label={t('serviceGuarantee.refunded')}>{money(payment.refundedCents)}</Fact> : null}
        </Facts>
        <PaymentText payment={payment} until={until} />
        {problem ? <ProblemNote problem={problem} money={money} canWithdraw={canAct && OPEN_PROBLEM.has(problem.status)} busy={busy} onWithdraw={() => withdraw.mutate(undefined)} /> : null}
        {mayAct ? (
          <div className="flex flex-wrap gap-2">
            {payment.canConfirmOk ? (
              <Button onClick={() => setDialog('confirm')} disabled={busy} data-testid="host-guarantee-confirm-ok">
                <ShieldCheck aria-hidden="true" />
                {t('serviceGuarantee.confirmOk.open')}
              </Button>
            ) : null}
            {payment.canReportProblem ? (
              <Button variant="outline" onClick={() => setDialog('report')} disabled={busy} data-testid="host-guarantee-report">
                {t('serviceGuarantee.report.open')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {dialog === 'confirm' ? (
        <ConfirmOkDialog
          busy={confirm.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => confirm.mutate(undefined, { onSuccess: () => setDialog(null) })}
        />
      ) : null}
      {dialog === 'report' ? (
        <ReportProblemDialog
          deadline={until}
          busy={report.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={(reason, text) => report.mutate({ reason, text }, { onSuccess: () => setDialog(null) })}
        />
      ) : null}
    </PlainSection>
  );
}

function PaymentText({ payment, until }: { payment: HostServicePayment; until: string | null }) {
  const { t } = useTranslation();
  const lines: string[] = [];
  if (payment.status === 'Requested' || payment.status === 'Processing') {
    if (payment.guaranteed) lines.push(t('serviceGuarantee.beforePayment'));
  } else if (until && (payment.canConfirmOk || payment.canReportProblem)) {
    lines.push(t('serviceGuarantee.heldUntil', { when: until }));
    if (payment.guaranteed) lines.push(t('serviceGuarantee.refundRule'));
  } else if (payment.status === 'Released' || payment.status === 'Paid') {
    lines.push(t('serviceGuarantee.released'));
  }
  if (lines.length === 0) return null;
  return (
    <div className="space-y-1 text-sm text-muted-foreground" data-testid="host-guarantee-text">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

interface ProblemNoteProps {
  problem: HostServiceProblem;
  money: (cents: number) => string;
  canWithdraw: boolean;
  busy: boolean;
  onWithdraw: () => void;
}

function ProblemNote({ problem, money, canWithdraw, busy, onWithdraw }: ProblemNoteProps) {
  const { t, i18n } = useTranslation();
  const refund = problem.status === 'ResolvedForCustomer' && problem.refundCents ? money(problem.refundCents) : null;
  return (
    <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-sm" data-testid="host-guarantee-problem" data-status={problem.status}>
      <p className="font-medium">{t('serviceGuarantee.problem.title')}</p>
      <p>{problem.openedBy === 'system' ? t('serviceGuarantee.problem.openedByCasaZen') : t(`supplierSite.request.dispute.reasons.${problem.reason}`)}</p>
      <p className="text-muted-foreground">
        {t(`serviceGuarantee.problem.status.${problem.status}`, { when: formatRomeDateTime(problem.supplierReplyDueAt, i18n.language) })}
      </p>
      {refund ? <p>{t(problem.settled ? 'serviceGuarantee.problem.refundDone' : 'serviceGuarantee.problem.refundPending', { amount: refund })}</p> : null}
      {canWithdraw ? (
        <Button variant="outline" size="sm" onClick={onWithdraw} disabled={busy} data-testid="host-guarantee-withdraw">
          {t('serviceGuarantee.problem.withdraw')}
        </Button>
      ) : null}
    </div>
  );
}

function ConfirmOkDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent data-testid="host-guarantee-confirm-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceGuarantee.confirmOk.title')}</DialogTitle>
          <DialogDescription>{t('serviceGuarantee.confirmOk.text')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {t('serviceGuarantee.confirmOk.back')}
          </Button>
          <Button onClick={onConfirm} disabled={busy} data-testid="host-guarantee-confirm-send">
            {t('serviceGuarantee.confirmOk.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReportProblemDialogProps {
  deadline: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (reason: string, text: string) => void;
}

function ReportProblemDialog({ deadline, busy, onCancel, onConfirm }: ReportProblemDialogProps) {
  const { t } = useTranslation();
  const textId = useId();
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const trimmed = text.trim();
  const textMissing = reason === 'other' && trimmed.length === 0;
  const textTooLong = trimmed.length > TEXT_MAX;

  const submit = () => {
    setTried(true);
    if (reason === null || textMissing || textTooLong) return;
    onConfirm(reason, trimmed);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent data-testid="host-guarantee-report-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceGuarantee.report.title')}</DialogTitle>
          <DialogDescription>{t('serviceGuarantee.report.text')}</DialogDescription>
        </DialogHeader>
        {deadline ? <p className="text-sm text-muted-foreground">{t('serviceGuarantee.report.deadline', { when: deadline })}</p> : null}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">{t('serviceGuarantee.report.reasonLegend')}</legend>
          {COMPLAINT_REASONS.map((code) => (
            <label key={code} className="flex items-center gap-2 text-sm">
              <input type="radio" name="host-problem-reason" value={code} checked={reason === code} onChange={() => setReason(code)} />
              <span>{t(`supplierSite.request.dispute.reasons.${code}`)}</span>
            </label>
          ))}
          {tried && reason === null ? (
            <p role="alert" className="text-sm text-destructive">
              {t('serviceGuarantee.report.reasonRequired')}
            </p>
          ) : null}
        </fieldset>
        <div className="space-y-1">
          <label htmlFor={textId} className="text-sm font-medium">
            {t('serviceGuarantee.report.textLabel')}
          </label>
          <Textarea id={textId} rows={4} maxLength={TEXT_MAX + 200} value={text} onChange={(event) => setText(event.target.value)} data-testid="host-guarantee-report-text" />
          <p className="text-xs text-muted-foreground">{t('serviceGuarantee.report.textHint')}</p>
          {tried && (textMissing || textTooLong) ? (
            <p role="alert" className="text-sm text-destructive">
              {t(textTooLong ? 'serviceGuarantee.report.textTooLong' : 'serviceGuarantee.report.textRequired')}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {t('serviceGuarantee.report.back')}
          </Button>
          <Button onClick={submit} disabled={busy} data-testid="host-guarantee-report-send">
            {t('serviceGuarantee.report.send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
