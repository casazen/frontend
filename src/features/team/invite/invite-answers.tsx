import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { SettingsCard } from '@/components/shared/settings-card';
import { orgRoleLabel } from '../../account/account-roles';
import type { InviteValues } from './invite-model';

/** What was answered in the steps before this one. The last step has the whole summary, so there it is not repeated. */
export function InviteAnswers({ stepId }: { stepId: string }) {
  const { t } = useTranslation();
  const values = useWatch<InviteValues>() as InviteValues;
  if (stepId === 'review') return null;
  const facts = stepId === 'who' ? [] : [
    { label: t('team.invite.who.name'), value: values.name },
    { label: t('team.invite.who.email'), value: values.email },
    { label: t('team.invite.who.language'), value: t(values.language === 'en' ? 'team.invite.who.languageEn' : 'team.invite.who.languageIt') },
    ...(stepId === 'where' ? [{ label: t('team.invite.review.role'), value: orgRoleLabel(values.role, t) }] : []),
  ];
  return (
    <SettingsCard title={t('team.invite.previousSteps')} testId="invite-answers">
      {facts.length === 0 ? <p className="text-sm text-muted-foreground">{t('team.invite.previousStepsEmpty')}</p> : (
        <dl className="grid grid-cols-[minmax(6rem,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-muted-foreground">{fact.label}</dt>
              <dd className="break-words font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {stepId !== 'who' && <p className="text-xs text-muted-foreground">{t('team.invite.availableRoles')}</p>}
    </SettingsCard>
  );
}
