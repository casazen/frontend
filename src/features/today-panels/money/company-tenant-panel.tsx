import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { failureText, messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { SHORT_LET_REGIMES, TENANT_DECISION_REASON_MAX } from '@/features/owner-accounting/tenant-decision-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { useCompanyTenantCase, useDecideCompanyTenant } from '@/queries/use-owner-tax-checks';
import type { ShortLetTaxRegime } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelNote } from '../panel-parts';

const T = 'ownerAccounting.tenantDecision';

export default function CompanyTenantPanel({ item }: { item: WorkItem }) {
  const { t, i18n } = useTranslation();
  const { date } = useOwnerFormat();
  const action = usePanelAction();
  const bookingId = item.row.source?.activity?.entityId ?? '';
  const { cases, older, list, kase, retry } = useCompanyTenantCase(bookingId);
  const decide = useDecideCompanyTenant();
  // No answer is offered: the regime is the choice of the person.
  const [regime, setRegime] = useState<ShortLetTaxRegime | null>(null);
  const [reason, setReason] = useState('');
  const note = reason.trim();
  const failed = cases.isError || (older.isError && kase === null);

  const submit = () => void action.run(async () => {
    if (regime === null) return;
    await decide.mutateAsync({ bookingId, regime, reason: note });
    return { title: t(`${T}.done`), body: t(`${T}.regime.${regime}.title`) };
  }, { message: (error) => failureText(error, t, i18n.exists) });

  return (
    <PanelFrame
      action={action}
      loading={!failed && (cases.isPending || older.isLoading)}
      failed={failed && { error: messageOf(retry.error, t), onRetry: () => void retry.refetch() }}
      title={t(`${T}.title`)}
      subtitle={kase ? [t(`${T}.stay`, { code: kase.bookingCode, property: kase.propertyName }), t(`${T}.days`, { checkIn: date(kase.checkIn), checkOut: date(kase.checkOut) })].join(' · ') : undefined}
      submitLabel={t(`${T}.confirm`)}
      onSubmit={kase ? submit : undefined}
    >
      {kase ? (
        <>
          <div className="space-y-1.5 text-sm">
            <p>{t(`${T}.description`)}</p>
            <p>{t(`${T}.readings.agency`)}</p>
            <p>{t(`${T}.readings.cassation`)}</p>
            <p className="font-semibold">{t(`${T}.readings.advice`)}</p>
          </div>
          <PanelChoices legend={t(`${T}.legend`)} needed={regime === null}>
            {SHORT_LET_REGIMES.map((value) => (
              <ChoiceCard key={value} name="panel-tenant-regime" value={value} checked={regime === value} onChange={() => setRegime(value)}
                title={t(`${T}.regime.${value}.title`)} description={t(`${T}.regime.${value}.description`)} data-testid={`tenant-regime-${value}`} />
            ))}
          </PanelChoices>
          <Field label={t(`${T}.reason`)} hint={t(`${T}.reasonHint`)} counter={`${reason.length}/${TENANT_DECISION_REASON_MAX}`}>
            <Textarea value={reason} maxLength={TENANT_DECISION_REASON_MAX} rows={3} onChange={(event) => setReason(event.target.value)} data-panel-needed={note === '' ? '' : undefined} data-testid="tenant-reason" />
          </Field>
        </>
      ) : <PanelNote>{t(list ? `${T}.gone` : `${T}.noAccess`)}</PanelNote>}
    </PanelFrame>
  );
}
