import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OwnerStayDecisionKind, OwnerStayForAgency } from '@/api/owner-stays.api';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { formatStayDate } from '@/lib/stay-dates';
import { useAskOwner } from '@/queries/use-owner-collaboration';
import { useAgencyOwnerStays, useDecideOwnerStay } from '@/queries/use-owner-stays';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import { OWNER_MESSAGE_MAX } from './ask-owner';

export default function OwnerStayPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const admin = isOrgBillingAdmin(contexts);
  const stays = useAgencyOwnerStays(admin);
  if (!admin) return <PanelFrame><PanelNote>{t('panels.owner.adminOnly')}</PanelNote></PanelFrame>;
  if (!stays.data) return <PanelFrame loading={stays.isLoading} failed={stays.isError && { onRetry: () => void stays.refetch() }} />;
  const found = stays.data.find(({ stay }) => stay.id === item.row.source?.activity?.entityId);
  return found ? <OwnerStay request={found} /> : <PanelFrame><PanelNote>{t('owners.stayDecision.notFound')}</PanelNote></PanelFrame>;
}

function OwnerStay({ request: { stay, ownerName: name } }: { request: OwnerStayForAgency }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const decide = useDecideOwnerStay();
  const tell = useAskOwner();
  const [refusing, setRefusing] = useState(false);
  const [message, setMessage] = useState('');
  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'long' });
  const dates = `${day(stay.startDate)} – ${day(stay.endDate)}`;

  const run = (decision: OwnerStayDecisionKind) => void action.run(async () => {
    await decide.mutateAsync({ stayId: stay.id, decision });
    const title = t(`owners.stayDecision.done.${decision}`);
    if (message.trim() === '') return { title };
    try {
      await tell.mutateAsync({
        ownerId: stay.propertyOwnerId, topic: 'ownerStay', ownerStayId: stay.id,
        subject: t('panels.ownerStay.subject', { home: stay.propertyName, dates }).slice(0, 160), body: message.trim(),
      });
      return { title, body: t('panels.ownerStay.told', { name }) };
    } catch {
      return { title, body: t('panels.ownerStay.notTold', { name }) };
    }
  }, { fallback: t('owners.stayDecision.failed') });

  if (stay.state === 'sync_failed') {
    return (
      <PanelFrame action={action} title={t('panels.ownerStay.syncTitle', { home: stay.propertyName })} subtitle={`${name} · ${dates}`} submitLabel={t('owners.stayDecision.retry-sync')} onSubmit={() => run('retry-sync')}>
        <PanelNote tone="warn">{t('panels.ownerStay.syncFailed')}</PanelNote>
      </PanelFrame>
    );
  }
  if (stay.state !== 'requested') {
    return <PanelFrame title={t('owners.stayDecision.title')} subtitle={`${name} · ${dates}`}><PanelNote>{t(`ownerPortal.stays.state.${stay.state}.title`)}</PanelNote></PanelFrame>;
  }

  return (
    <PanelFrame
      action={action}
      title={t('panels.ownerStay.title', { name, home: stay.propertyName })}
      subtitle={`${dates} · ${t('owners.stayDecision.nights', { count: stay.nights })}`}
      submitLabel={t(refusing ? 'owners.stayDecision.reject' : 'owners.stayDecision.approve')}
      submitVariant={refusing ? 'destructive' : undefined}
      onSubmit={() => run(refusing ? 'reject' : 'approve')}
      others={[refusing ? { label: t('panels.owner.back'), onClick: () => setRefusing(false) } : { label: t('owners.stayDecision.reject'), onClick: () => setRefusing(true) }]}
    >
      <PanelNote tone={refusing ? 'warn' : 'info'}>{t(refusing ? 'panels.ownerStay.refuseEffect' : 'panels.ownerStay.approveEffect', { name })}</PanelNote>
      <Field label={t('panels.owner.message', { name })} optional>
        <Textarea rows={3} maxLength={OWNER_MESSAGE_MAX} value={message} onChange={(event) => setMessage(event.target.value)} />
      </Field>
    </PanelFrame>
  );
}
