import { useAppShell } from '@/components/layout/app-shell-context';
import { AutomationHost } from '@/features/automation/automation-host';

/** The shell of the short rents already holds the panel of the automations: in Impostazioni the page brings its own. */
export function AgentAutomations() {
  return useAppShell()?.contextKey === 'short-rent' ? null : <AutomationHost />;
}
