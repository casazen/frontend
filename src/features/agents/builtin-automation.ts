import { AUTOMATION_KINDS, HOST_KIND_OF, type AutomationKind } from '@/features/automation/automation-model';

/** The server names the work it does by itself as in its own enum (`Balances`) or as the panels of the Cruscotto do (`balances`). */
export function automationKindOf(builtin: string | null): AutomationKind | undefined {
  if (builtin === null) return undefined;
  const name = builtin.toLowerCase();
  return AUTOMATION_KINDS.find((kind) => kind.toLowerCase() === name || (kind in HOST_KIND_OF && HOST_KIND_OF[kind as keyof typeof HOST_KIND_OF].toLowerCase() === name));
}
