import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AutomationKind } from '@/features/automation/automation-model';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { getProblemMessage } from '@/lib/api-errors';
import type { HostCalendarResponse } from '@/types/host-calendar.types';

export interface PanelOutcome {
  title: string;
  body?: string;
}

export interface PanelContextValue {
  item: WorkItem;
  today: string;
  calendar?: HostCalendarResponse;
  phone: boolean;
  /** What the registry says can take this work over. */
  automation?: AutomationKind;
  /** The server confirmed: the panel says so and offers the next activity. Never call it before the answer. */
  done: (outcome: PanelOutcome) => void;
  close: () => void;
  /** Closes without asking: everything is saved. */
  leave: () => void;
  /** Closes only when nothing was typed, for a window that opens over the panel. */
  stepAside: () => void;
  /** For what is not typed in a field of the form, such as a dropped file: closing then asks first. */
  setDirty: (dirty: boolean) => void;
  setBusy: (busy: boolean) => void;
}

export const PanelContext = createContext<PanelContextValue | null>(null);

export function usePanel(): PanelContextValue {
  const panel = useContext(PanelContext);
  if (!panel) throw new Error('usePanel needs the host of the panels');
  return panel;
}

interface RunOptions {
  /** Tells which button is working, when the panel has more than one. */
  key?: string;
  /** Said when the error has no words of its own. */
  fallback?: string;
  message?: (error: unknown) => string | undefined;
}

export interface PanelAction {
  busy: string | null;
  error: string | null;
  setError: (error: string | null) => void;
  /** Resolves to true when the work succeeded. An outcome closes the activity; without one the panel stays open. */
  run: (work: () => Promise<PanelOutcome | void>, options?: RunOptions) => Promise<boolean>;
}

/** One save at a time, with its error kept next to the buttons and what was typed left where it is. */
export function usePanelAction(): PanelAction {
  const { t } = useTranslation();
  const { done, setBusy: holdPanel } = usePanel();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback<PanelAction['run']>(async (work, options = {}) => {
    if (running.current) return false;
    running.current = true;
    setBusy(options.key ?? 'main');
    holdPanel(true);
    setError(null);
    try {
      const outcome = await work();
      if (outcome) done(outcome);
      return true;
    } catch (failure) {
      setError(options.message?.(failure) ?? getProblemMessage(failure, t) ?? options.fallback ?? t('panels.frame.failed'));
      return false;
    } finally {
      running.current = false;
      setBusy(null);
      holdPanel(false);
    }
  }, [done, holdPanel, t]);

  return { busy, error, setError, run };
}
