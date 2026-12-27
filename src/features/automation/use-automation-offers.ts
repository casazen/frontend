import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled, isEntryReplaced } from '@/config/route-manifest';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAssistantRules } from '@/queries/use-assistant-settings';
import { useHostAutomations } from '@/queries/use-host-automations';
import { useRoutines } from '@/queries/routines';
import { hasLiveCleaning, HOST_KIND_OF, isWithoutAi, type HostKind, type AutomationKind } from './automation-model';

export const ROUTINES_PATH = '/app/short-rent/automations';
export const ASSISTANT_PATH = '/app/short-rent/settings/assistant';
export const SENDER_PATH = '/app/short-rent/compliance/sender';

/** The name of the page where a routine is kept: «Agenti AI» once it has taken the place of «Routine AI», whose address then leads there. */
export function useRoutinesPlace(): string {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const routines = getManifestEntry(ROUTINES_PATH);
  return t(routines && isEntryReplaced(routines, flags) ? 'nav.agents' : 'nav.routines');
}

export type AutomationState = 'available' | 'active' | 'needsModule' | 'unknown';
export type AutomationOffers = Partial<Record<AutomationKind, AutomationState>>;

/** What this person can hand over. A kind that is not there is never offered: its page is closed to them or its function is off. */
export function useAutomationOffers(wanted = true): AutomationOffers {
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const ai = useCommercialModule('ai');
  const on = wanted && flags.dashboardTodayCards && flags.dashboardPlanner;
  const canOpen = (path: string) => {
    const entry = getManifestEntry(path);
    return Boolean(on && entry && hasEntryPermission(entry, hasPermission) && isEntryFeatureEnabled(entry, flags));
  };
  const routinesOpen = canOpen(ROUTINES_PATH);
  const repliesOpen = canOpen(ASSISTANT_PATH) && flags.assistantAutoSend && hasPermission('short-rent', 'booking.read');
  const senderOpen = canOpen(SENDER_PATH);
  const routines = useRoutines(routinesOpen && ai);
  const rules = useAssistantRules(repliesOpen && ai);
  const hostOpen = Boolean(on && hasPermission('short-rent', 'property.write'));
  const host = useHostAutomations(hostOpen);

  return useMemo(() => {
    const saved = Array.isArray(host.data) ? host.data : [];
    const hostKinds = Object.fromEntries((Object.keys(HOST_KIND_OF) as HostKind[]).flatMap((kind) => {
      const automation = saved.find((item) => item.kind === HOST_KIND_OF[kind]);
      if (!hostOpen || !automation?.available) return [];
      return [[kind, !ai && !isWithoutAi(kind) ? 'needsModule' : automation.enabled && automation.mode !== 'Trial' ? 'active' : 'available']];
    })) as AutomationOffers;
    return {
      ...hostKinds,
      ...(routinesOpen ? {
        cleaning: !ai ? 'needsModule' : !routines.isSuccess ? 'unknown' : hasLiveCleaning(routines.data) ? 'active' : 'available',
        custom: ai ? 'available' : 'needsModule',
      } : {}),
      ...(repliesOpen ? { replies: !ai ? 'needsModule' : !rules.data ? 'unknown' : rules.data.enabled && rules.data.autoSend ? 'active' : 'available' } : {}),
      ...(senderOpen ? { alloggiati: 'available' } : {}),
    } satisfies AutomationOffers;
  }, [ai, routinesOpen, repliesOpen, senderOpen, routines.isSuccess, routines.data, rules.data, hostOpen, host.data]);
}

export function isOffered(state: AutomationState | undefined): boolean {
  return state === 'available' || state === 'needsModule';
}
