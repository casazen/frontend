import { useMemo } from 'react';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled } from '@/config/route-manifest';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useAssistantRules } from '@/queries/use-assistant-settings';
import { useRoutines } from '@/queries/routines';
import { cleaningRoutineOf, isLive, type AutomationKind } from './automation-model';

export const ROUTINES_PATH = '/app/short-rent/automations';
export const ASSISTANT_PATH = '/app/short-rent/settings/assistant';
export const SENDER_PATH = '/app/short-rent/compliance/sender';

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

  return useMemo(() => {
    const cleaning = cleaningRoutineOf(routines.data);
    return {
      ...(routinesOpen ? {
        cleaning: !ai ? 'needsModule' : !routines.isSuccess ? 'unknown' : cleaning && isLive(cleaning) ? 'active' : 'available',
        custom: ai ? 'available' : 'needsModule',
      } : {}),
      ...(repliesOpen ? { replies: !ai ? 'needsModule' : !rules.data ? 'unknown' : rules.data.enabled && rules.data.autoSend ? 'active' : 'available' } : {}),
      ...(senderOpen ? { alloggiati: 'available' } : {}),
    } satisfies AutomationOffers;
  }, [ai, routinesOpen, repliesOpen, senderOpen, routines.isSuccess, routines.data, rules.data]);
}

export function isOffered(state: AutomationState | undefined): boolean {
  return state === 'available' || state === 'needsModule';
}
