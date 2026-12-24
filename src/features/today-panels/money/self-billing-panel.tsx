import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { isFeatureEnabled } from '@/config/feature-flags';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { formatDocumentDay } from '@/features/fiscal/documents/document-model';
import {
  canCloseNotDue, canDiscardDraft, canIssueDraft, CLOSE_NOTE_MAX, CLOSE_REASONS, closeProblemOf, closeRequestOf, isDraftOutdated,
} from '@/features/fiscal/self-billing/self-billing-model';
import { closeProblemWords, keptWords, money, replacesWords } from '@/features/fiscal/self-billing/self-billing-words';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import {
  useCloseSelfBilling, useCorrectSelfBilling, useCreateSelfBillingDrafts, useDiscardSelfBilling, useIssueSelfBilling, useSelfBilling, useSelfBillingDetail,
} from '@/queries/use-self-billing';
import { useDocumentSdi } from '@/queries/use-fiscal-documents';
import { useWorkspace } from '@/hooks/use-workspace';
import type { SelfBillingDetail, SelfBillingListItem } from '@/types';
import { usePanel, usePanelAction, type PanelOutcome } from '../panel-context';
import { PanelFrame, type PanelButton } from '../panel-frame';
import { PanelAmount, PanelCheck, PanelChoices, PanelFacts, PanelNote } from '../panel-parts';

const PERIOD = /^SelfBillingPeriod:(\d{4}-\d{2})$/;

export default function SelfBillingPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const activity = item.row.source?.activity;
  const period = PERIOD.exec(activity?.entityType ?? '')?.[1];
  const list = useSelfBilling(period, period !== undefined);
  const [openId, setOpenId] = useState<string | null>(period ? null : activity?.entityId ?? null);
  const [told, setTold] = useState<string | null>(null);
  const drafts = (list.data ?? []).filter((draft) => draft.status === 'Draft');
  const current = openId ?? (drafts.find(canIssueDraft) ?? drafts[0])?.id ?? null;
  const detail = useSelfBillingDetail(current);
  const retry = { onRetry: () => { if (list.isError) void list.refetch(); else void detail.refetch(); } };

  if (list.isError || detail.isError) return <PanelFrame failed={retry} />;
  if ((period !== undefined && !list.data) || (current !== null && !detail.data)) return <PanelFrame loading />;
  if (!detail.data) return <PanelFrame><PanelNote>{t('panels.selfBilling.none')}</PanelNote></PanelFrame>;
  return (
    <SelfBilling
      key={detail.data.invoice.id}
      detail={detail.data}
      told={told}
      left={drafts.filter((draft) => draft.id !== current)}
      onNext={(outcome) => { setTold([outcome.title, outcome.body].filter(Boolean).join(' ')); setOpenId(null); }}
      onReplaced={(id, words) => { setTold(words); setOpenId(id); }}
    />
  );
}

interface SelfBillingProps {
  detail: SelfBillingDetail;
  told: string | null;
  left: readonly SelfBillingListItem[];
  /** More drafts of the month wait: the panel goes on with the next one. */
  onNext: (outcome: PanelOutcome) => void;
  onReplaced: (id: string, words: string) => void;
}

function SelfBilling({ detail, told, left, onNext, onReplaced }: SelfBillingProps) {
  const { t, i18n } = useTranslation();
  const { month } = useOwnerFormat();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const { done, setDirty } = usePanel();
  const action = usePanelAction();
  const { invoice, estimatedAmount } = detail;
  const sdiOn = isFeatureEnabled(flags, 'sdiSubmission');
  const rejected = invoice.status === 'Issued' && invoice.sdiStatus === 'rejected';
  const sdi = useDocumentSdi(invoice.id, 'guest', { enabled: sdiOn && rejected && hasPermission('short-rent', 'payment.read') });
  const issue = useIssueSelfBilling();
  const correct = useCorrectSelfBilling();
  const close = useCloseSelfBilling();
  const discard = useDiscardSelfBilling();
  const redo = useCreateSelfBillingDrafts();
  const [accepted, setAccepted] = useState(false);
  const [outdated, setOutdated] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  const cash = (amount: number) => money(amount, invoice.currency, i18n.language);
  const estimate = estimatedAmount > 0;
  const issuable = canIssueDraft(invoice);
  const correctable = sdiOn && invoice.canCorrect;
  const closable = sdiOn && canCloseNotDue(invoice);
  const discardable = canDiscardDraft(invoice);
  const finish = (outcome: PanelOutcome) => {
    setDirty(false);
    if (left.length > 0) onNext(outcome);
    else done(outcome);
  };

  const submitIssue = () => void action.run(async () => {
    const { invoice: issued } = await issue.mutateAsync({ documentId: invoice.id, request: { acceptEstimate: estimate && accepted } });
    finish({ title: issued.number ? t('selfBilling.detail.issue.doneNumbered', { number: issued.number }) : t('selfBilling.detail.issue.done'), body: t('panels.selfBilling.toSdi') });
  }, {
    message: (error) => {
      const old = isDraftOutdated(error);
      setOutdated(old);
      return old ? t('selfBilling.detail.issue.outdated') : getProblemMessage(error, t) ?? t('selfBilling.detail.issue.failed');
    },
  });

  const submitCorrect = () => void action.run(async () => {
    const replacement = await correct.mutateAsync({ documentId: invoice.id });
    if (replacement === null) throw new Error('unreadable');
    onReplaced(replacement.invoice.id, replacement.invoice.number ? t('selfBilling.correct.done', { number: replacement.invoice.number }) : t('selfBilling.correct.doneUnknown'));
  }, { message: (error) => (error instanceof Error && error.message === 'unreadable' ? t('selfBilling.correct.unreadable') : getProblemMessage(error, t) ?? t('selfBilling.correct.problem.failed')) });

  const submitDrop = () => void action.run(async () => {
    if (closable) {
      try {
        await close.mutateAsync({ documentId: invoice.id, request: closeRequestOf(reason, note) });
      } finally {
        close.reset();
      }
      finish({ title: invoice.number ? t('selfBilling.close.done', { number: invoice.number }) : t('selfBilling.close.doneUnknown') });
    } else {
      await discard.mutateAsync({ documentId: invoice.id });
      finish({ title: t('selfBilling.detail.discard.done') });
    }
  }, { message: (error) => (closable ? closeProblemWords(closeProblemOf(error), error, t) : getProblemMessage(error, t) ?? t('selfBilling.detail.discard.failed')) });

  const redoDrafts = () => void action.run(async () => {
    await redo.mutateAsync({ period: `${invoice.periodYear}-${String(invoice.periodMonth).padStart(2, '0')}` });
    onNext({ title: t('panels.selfBilling.redone') });
  }, { key: 'redo', fallback: t('selfBilling.drafts.failed') });

  const header = {
    action,
    title: t('panels.selfBilling.title', { portal: invoice.portalName }),
    subtitle: [t('panels.selfBilling.commissions', { month: month(invoice.periodYear, invoice.periodMonth) }), invoice.holderName].join(' · '),
  };

  if (dropping) {
    return (
      <PanelFrame {...header} submitLabel={t(closable ? 'selfBilling.close.confirm' : 'selfBilling.detail.discard.confirm')} submitVariant="destructive" onSubmit={submitDrop}
        others={[{ label: t('panels.selfBilling.back'), onClick: () => { setDropping(false); action.setError(null); } }]}>
        <PanelNote tone="warn">
          {closable
            ? [t('selfBilling.close.consequenceClosed'), t('selfBilling.close.consequenceReserved'), t('selfBilling.close.consequenceRegister')].join(' ')
            : t('selfBilling.detail.discard.description')}
        </PanelNote>
        {closable ? (
          <>
            <PanelChoices legend={t('selfBilling.close.reasonLegend')} needed={reason === ''}>
              {CLOSE_REASONS.map((code) => (
                <ChoiceCard key={code} name="self-billing-close" value={code} checked={reason === code} onChange={() => setReason(code)} title={t(`selfBilling.close.reason.${code}`)} />
              ))}
            </PanelChoices>
            <Field label={t('selfBilling.close.note.label')} hint={t('selfBilling.close.note.hint')} optional counter={`${note.length}/${CLOSE_NOTE_MAX}`}>
              <Textarea rows={3} maxLength={CLOSE_NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </>
        ) : null}
      </PanelFrame>
    );
  }

  const others: PanelButton[] = [];
  if (outdated) others.push({ key: 'redo', label: t('selfBilling.detail.issue.redo'), onClick: redoDrafts });
  if (closable || discardable) others.push({ label: t('panels.selfBilling.notDue'), onClick: () => { setDropping(true); action.setError(null); } });

  return (
    <PanelFrame
      {...header}
      submitLabel={t(correctable ? 'selfBilling.correct.button' : 'selfBilling.detail.issue.confirm')}
      onSubmit={correctable ? submitCorrect : issuable ? submitIssue : undefined}
      submitDisabled={outdated}
      others={others}
    >
      {told ? <PanelNote testId="self-billing-told"><span role="status">{told}</span></PanelNote> : null}
      <PanelAmount hint={left.length > 0 ? t('panels.selfBilling.left', { count: left.length }) : undefined}>{cash(invoice.total)}</PanelAmount>
      <PanelFacts facts={[
        { label: t('selfBilling.detail.totals.base'), value: cash(invoice.taxableBase) },
        { label: t('selfBilling.detail.totals.vat'), value: cash(invoice.vatAmount) },
        { label: t('panels.selfBilling.due'), value: formatDocumentDay(invoice.dueDate, i18n.language) },
      ]} />
      <ul role="list" className="space-y-1.5 border-t pt-3 text-sm" aria-label={t('selfBilling.detail.lines.title')}>
        {detail.lines.map((line) => (
          <li key={line.lineNumber} className="flex justify-between gap-4"><span className="min-w-0 wrap-anywhere">{line.description}</span><span className="shrink-0 tabular-nums">{cash(line.totalPrice)}</span></li>
        ))}
      </ul>
      {rejected ? <PanelNote tone="warn"><strong>{t('selfBilling.correct.reasonTitle')}</strong> {sdi.data?.reason ?? t('fiscalDocuments.sdi.reason.unknown')}</PanelNote> : null}
      {correctable ? <PanelNote>{[t('selfBilling.correct.consequenceDiscarded'), t('selfBilling.correct.consequenceDraft'), t('selfBilling.correct.consequenceIssue')].join(' ')}</PanelNote> : null}
      {invoice.replacesDocumentId ? <PanelNote>{replacesWords(t, invoice.number)}</PanelNote> : null}
      {invoice.keptReason ? <PanelNote tone="warn">{keptWords(t, invoice.keptReason, closable)}</PanelNote> : null}
      {issuable ? (
        <>
          {estimate ? (
            <PanelCheck needed={!accepted} name="self-billing-estimate" value="accepted" checked={accepted} onChange={(event) => setAccepted(event.target.checked)}
              title={t('selfBilling.detail.issue.accept', { amount: cash(estimatedAmount) })} description={t('selfBilling.detail.estimate.body', { amount: cash(estimatedAmount) })} data-testid="self-billing-estimate" />
          ) : null}
          <PanelNote tone="warn">{t('selfBilling.detail.issue.consequence')}</PanelNote>
        </>
      ) : null}
      {!issuable && !correctable && !invoice.keptReason ? <PanelNote>{t('panels.selfBilling.nothing')}</PanelNote> : null}
    </PanelFrame>
  );
}
