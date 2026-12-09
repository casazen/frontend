import { CalendarClock, CheckCircle2, CircleAlert, Hourglass, Loader2, MailX, PenLine, Send, type LucideIcon } from 'lucide-react';
import type { CalmTone } from '@/components/shared/calm/calm-tone';
import type { Campaign, CampaignStatus } from '@/types/campaign.types';

export type CampaignOutcome = 'draft' | 'pending' | 'approved' | 'scheduled' | 'sending' | 'sent' | 'sentNone' | 'failed';

interface OutcomeLook {
  icon: LucideIcon;
  tone: CalmTone;
}

export const OUTCOME_LOOK: Record<CampaignOutcome, OutcomeLook> = {
  draft: { icon: PenLine, tone: 'neutral' },
  pending: { icon: Hourglass, tone: 'warning' },
  approved: { icon: CheckCircle2, tone: 'info' },
  scheduled: { icon: CalendarClock, tone: 'info' },
  sending: { icon: Loader2, tone: 'info' },
  sent: { icon: Send, tone: 'success' },
  sentNone: { icon: MailX, tone: 'warning' },
  failed: { icon: CircleAlert, tone: 'danger' },
};

const BY_STATUS: Record<CampaignStatus, CampaignOutcome> = {
  Draft: 'draft',
  PendingApproval: 'pending',
  Approved: 'approved',
  Scheduled: 'scheduled',
  Sending: 'sending',
  Sent: 'sent',
  Failed: 'failed',
};

// A campaign marked sent that delivered no e-mail is not a success: older sends ended «Inviata» with nobody reached.
export function outcomeOf(campaign: Pick<Campaign, 'status' | 'sentCount'>): CampaignOutcome {
  if (campaign.status === 'Sent' && campaign.sentCount === 0) return 'sentNone';
  return BY_STATUS[campaign.status];
}

export type CampaignFilter = 'all' | 'drafts' | 'waiting' | 'scheduled' | 'sent';

export const CAMPAIGN_FILTERS: readonly CampaignFilter[] = ['all', 'drafts', 'waiting', 'scheduled', 'sent'];

const FILTER_STATUSES: Record<Exclude<CampaignFilter, 'all'>, readonly CampaignStatus[]> = {
  drafts: ['Draft'],
  waiting: ['PendingApproval', 'Approved', 'Failed'],
  scheduled: ['Scheduled', 'Sending'],
  sent: ['Sent'],
};

export function matchesFilter(campaign: Pick<Campaign, 'status'>, filter: CampaignFilter): boolean {
  return filter === 'all' || FILTER_STATUSES[filter].includes(campaign.status);
}

export function referenceDateOf(campaign: Pick<Campaign, 'sentAt' | 'scheduledAt' | 'createdAt'>): string {
  return campaign.sentAt ?? campaign.scheduledAt ?? campaign.createdAt;
}

const MONTH_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit' });

export function monthKeyOf(instant: string): string {
  return MONTH_KEY.format(new Date(instant)).slice(0, 7);
}

export interface CampaignMonth<T> {
  key: string;
  items: T[];
}

export function groupByMonth<T extends Pick<Campaign, 'sentAt' | 'scheduledAt' | 'createdAt'>>(campaigns: readonly T[]): CampaignMonth<T>[] {
  const sorted = [...campaigns].sort((a, b) => referenceDateOf(b).localeCompare(referenceDateOf(a)));
  const months: CampaignMonth<T>[] = [];
  for (const campaign of sorted) {
    const key = monthKeyOf(referenceDateOf(campaign));
    const last = months[months.length - 1];
    if (last?.key === key) last.items.push(campaign);
    else months.push({ key, items: [campaign] });
  }
  return months;
}

// Deleting is decided by the server; the menu offers it only where it can succeed, so the host does not meet a refusal for nothing.
export function mayDelete(campaign: Pick<Campaign, 'status' | 'sentCount' | 'errorCount'>): boolean {
  if (campaign.sentCount > 0 || campaign.errorCount > 0) return false;
  return campaign.status === 'Draft' || campaign.status === 'Approved' || campaign.status === 'Failed';
}

export const CAMPAIGN_PATH = '/app/short-rent/crm/campaigns';

export const campaignPath = (id: string) => `${CAMPAIGN_PATH}/${encodeURIComponent(id)}`;

const KNOWN_ERRORS = new Set(['campaign_no_recipients', 'crm_unavailable', 'campaign_send_failed']);

export function errorKeyOf(code: string): string {
  return KNOWN_ERRORS.has(code) ? code : 'other';
}
