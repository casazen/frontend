import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { CLEANING_VAT_ANSWERS, cleaningVatProblemOf, yesRateOf } from '@/features/owner-accounting/cleaning-vat-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { useAnswerCleaningVat, useCleaningVatQuestion } from '@/queries/use-cleaning-vat';
import type { CleaningVatAnswer, CleaningVatQuestion } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelChoices, PanelNote } from '../panel-parts';

export default function CleaningVatPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const requestId = item.row.source?.activity?.entityId ?? '';
  const query = useCleaningVatQuestion(requestId);
  const title = t('panels.cleaningVat.title');
  if (query.data) return <VatForm requestId={requestId} question={query.data} title={title} />;
  return (
    <PanelFrame title={title} loading={query.isPending}
      failed={!query.isPending && { error: t(`ownerAccounting.cleaningVat.problem.${query.isError ? cleaningVatProblemOf(query.error) : 'forbidden'}`), onRetry: () => void query.refetch() }} />
  );
}

function VatForm({ requestId, question, title }: { requestId: string; question: CleaningVatQuestion; title: string }) {
  const { t } = useTranslation();
  const { date, percent } = useOwnerFormat();
  const action = usePanelAction();
  const save = useAnswerCleaningVat(requestId);
  const [answer, setAnswer] = useState<CleaningVatAnswer | null>(null);
  const [remember, setRemember] = useState(false);
  const rate = yesRateOf(question.standardRatePercent);
  const label = (choice: CleaningVatAnswer) => choice === 'Applied' && rate === null
    ? t('ownerAccounting.cleaningVat.answer.AppliedNoRate')
    : t(`ownerAccounting.cleaningVat.answer.${choice}`, { rate: rate === null ? '' : percent(rate) });
  const hint = (choice: CleaningVatAnswer) => choice === 'Applied'
    ? (rate === null ? t('ownerAccounting.cleaningVat.yesUnavailable') : undefined)
    : choice === 'NotApplied' ? t('panels.cleaningVat.noHint') : t('ownerAccounting.cleaningVat.unknownHint');

  const submit = () => void action.run(async () => {
    const saved = await save.mutateAsync({ answer: answer!, remember: remember && question.canRemember && answer !== 'Unknown' });
    return { title: t('ownerAccounting.cleaningVat.saved', { answer: label(saved.answer ?? answer!) }) };
  }, { message: (error) => t(`ownerAccounting.cleaningVat.problem.${cleaningVatProblemOf(error)}`) });

  return (
    <PanelFrame action={action} title={title} subtitle={[question.supplierName, t('panels.cleaningVat.when', { date: date(question.cleaningDate) })].filter(Boolean).join(' · ')}
      submitLabel={t('panels.cleaningVat.save')} onSubmit={submit}>
      <PanelNote>{t('ownerAccounting.cleaningVat.description')}</PanelNote>
      <PanelChoices legend={t('panels.cleaningVat.legend')} needed={answer === null}>
        {CLEANING_VAT_ANSWERS.map((choice) => (
          <ChoiceCard key={choice} name="cleaning-vat" value={choice} title={label(choice)} description={hint(choice)} disabled={choice === 'Applied' && rate === null}
            checked={answer === choice} onChange={() => setAnswer(choice)} />
        ))}
      </PanelChoices>
      {question.canRemember && answer !== 'Unknown' ? (
        <PanelCheck title={t('ownerAccounting.cleaningVat.remember')} description={t('ownerAccounting.cleaningVat.rememberHint')} checked={remember} onChange={(event) => setRemember(event.target.checked)} />
      ) : null}
    </PanelFrame>
  );
}
