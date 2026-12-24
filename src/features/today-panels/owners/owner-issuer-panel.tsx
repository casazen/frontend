import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { OwnerIssuerFields } from '@/features/owners/components/owner-issuer-profile-form';
import { isItalianProfile, missingFieldsOf } from '@/features/owners/owner-issuer-model';
import { useOwnerIssuerForm } from '@/features/owners/use-owner-issuer-form';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useOwnerNames } from '@/queries/use-owner-accounting';
import { useOwnerIssuerProfile } from '@/queries/use-owner-issuer-profile';
import type { OwnerIssuerProfile } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import { AskOwner } from './ask-owner';

export default function OwnerIssuerPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const admin = isOrgBillingAdmin(contexts);
  const ownerId = item.row.source?.activity?.entityId ?? '';
  const profile = useOwnerIssuerProfile(ownerId, admin);
  const owners = useOwnerNames(admin);
  if (!admin || profile.data === null) return <PanelFrame><PanelNote>{t('panels.owner.adminOnly')}</PanelNote></PanelFrame>;
  if (!profile.data || !owners.data) {
    return <PanelFrame loading={profile.isLoading || owners.isLoading} failed={(profile.isError || owners.isError) && { onRetry: () => { void profile.refetch(); void owners.refetch(); } }} />;
  }
  if (profile.data.masked || !isItalianProfile(profile.data)) return <PanelFrame><PanelNote>{t('panels.ownerIssuer.elsewhere')}</PanelNote></PanelFrame>;
  const owner = owners.data.find((candidate) => candidate.id === ownerId);
  return <OwnerIssuer ownerId={ownerId} profile={profile.data} name={owner?.firstName.trim() || t('panels.owner.unnamed')} home={item.row.property?.name} />;
}

function OwnerIssuer({ ownerId, profile, name, home }: { ownerId: string; profile: OwnerIssuerProfile; name: string; home?: string }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const state = useOwnerIssuerForm(ownerId, profile);
  const [asking, setAsking] = useState(false);
  const title = t('panels.ownerIssuer.title', { name });

  if (asking) {
    return (
      <AskOwner name={name} title={title} onBack={() => setAsking(false)} question={{
        ownerId, topic: 'general', subject: t('panels.ownerIssuer.askSubject'), body: t('panels.ownerIssuer.askBody', { name }),
      }} />
    );
  }

  const save = () => void action.run(async () => {
    const saved = await state.send();
    if (saved.canIssue) return { title: t('ownerIssuer.saved.ready'), body: t('panels.ownerIssuer.savedBody') };
    const fields = missingFieldsOf(saved).map((field) => t(`ownerIssuer.fields.${field}.label`)).join(', ');
    action.setError(fields ? t('ownerIssuer.state.missing', { fields }) : t('ownerIssuer.state.missingUnknown'));
  }, { fallback: t('ownerIssuer.saveFailed') });

  return (
    <PanelFrame
      action={action}
      title={title}
      subtitle={home}
      submitLabel={t('ownerIssuer.save')}
      onSubmit={save}
      others={[{ label: t('panels.ownerIssuer.ask', { name }), onClick: () => setAsking(true) }]}
    >
      <OwnerIssuerFields profile={profile} state={state} needed={['regime', ...missingFieldsOf(profile)]} />
      <PanelNote>{t('ownerIssuer.confirmNote')}</PanelNote>
    </PanelFrame>
  );
}
