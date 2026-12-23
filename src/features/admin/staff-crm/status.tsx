import { Ban, CircleHelp, Mail, MessageCircle, Phone, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { ACTIVITY_LOOK, exclusion, INVITATION_LOOK, stagesOf, stageText, type Invitation, type InvitationStatus, type Prospect } from './model';

export function StagePill({ record }: { record: Prospect }) {
  const { t } = useTranslation();
  if (record.blocked) return <StatusPill tone="danger" icon={Ban}>{t('staffCrm.blocked')}</StatusPill>;
  const stage = stagesOf(record.supplier).find((item) => item.value === record.stage);
  return <StatusPill tone={stage?.tone} icon={stage?.icon ?? CircleHelp}>{stageText(record.stage, t)}</StatusPill>;
}

export function InvitationPill({ invitation }: { invitation?: Invitation }) {
  const { t, i18n } = useTranslation();
  const status = (invitation?.status ?? 'none') as InvitationStatus;
  const look = INVITATION_LOOK[status] ?? INVITATION_LOOK.none;
  return (
    <StatusPill tone={look.tone} icon={look.icon}>
      {status === 'pending' && invitation?.expires
        ? t('staffCrm.invitation.pendingUntil', { date: formatRomeDateTime(invitation.expires, i18n.language, { dateStyle: 'short' }) })
        : t(`staffCrm.invitation.${status}`)}
    </StatusPill>
  );
}

export function ActivityPill({ state }: { state: string }) {
  const { t } = useTranslation();
  const look = ACTIVITY_LOOK[state] ?? ACTIVITY_LOOK.unknown;
  return <StatusPill tone={look.tone} icon={look.icon}>{t(`staffCrm.state.${ACTIVITY_LOOK[state] ? state : 'unknown'}`)}</StatusPill>;
}

const CHANNELS: { id: 'email' | 'whatsapp' | 'call'; icon: LucideIcon }[] = [
  { id: 'email', icon: Mail },
  { id: 'whatsapp', icon: MessageCircle },
  { id: 'call', icon: Phone },
];

export function VerifiedChannels({ record }: { record: Prospect }) {
  const { t } = useTranslation();
  const open = CHANNELS.filter(({ id }) => !exclusion(record, id));
  if (open.length === 0) return <span className="text-muted-foreground">{t('staffCrm.noChannel')}</span>;
  return (
    <span className="inline-flex gap-1.5">
      {open.map(({ id, icon: Icon }) => (
        <span key={id} role="img" aria-label={t(`staffCrm.verified.${id}`)} title={t(`staffCrm.verified.${id}`)} className="grid size-7 place-items-center rounded-md border bg-card">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      ))}
    </span>
  );
}
