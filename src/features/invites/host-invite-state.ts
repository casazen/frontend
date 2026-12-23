import { Ban, CheckCircle2, Clock, Hourglass, type LucideIcon } from 'lucide-react';
import type { StatusTone } from '@/lib/status-dictionary';
import type { HostInviteState } from '@/types/host-invites';

export const HOST_INVITE_STATE_VIEW: Record<HostInviteState, { tone: StatusTone; icon: LucideIcon }> = {
  Pending: { tone: 'warning', icon: Hourglass },
  Used: { tone: 'success', icon: CheckCircle2 },
  Expired: { tone: 'neutral', icon: Clock },
  Revoked: { tone: 'danger', icon: Ban },
};
