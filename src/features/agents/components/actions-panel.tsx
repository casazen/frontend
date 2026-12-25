import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AgentPanel } from './agent-panel';

export interface FlowAction {
  key: string;
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface ActionsPanelProps {
  title: string;
  withAi: boolean;
  actions: readonly FlowAction[];
  busy: boolean;
  onClose: () => void;
}

export function ActionsPanel({ title, withAi, actions, busy, onClose }: ActionsPanelProps) {
  const { t } = useTranslation();
  return (
    <AgentPanel title={title} withAi={withAi} busy={busy} onClose={onClose} testId="agent-actions-panel" footer={<Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('agents.close')}</Button>}>
      <ul role="list" className="divide-y divide-(--stone-100) overflow-hidden rounded-lg border border-(--stone-300) bg-card">
        {actions.map(({ key, label, onSelect, danger, disabled }) => (
          <li key={key}>
            <button type="button" disabled={busy || disabled} onClick={onSelect} data-testid={`agent-action-${key}`}
              className={cn('block min-h-12 w-full px-4 py-2 text-start text-[15px] font-medium wrap-anywhere hover:bg-(--stone-50) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-50', danger && 'text-danger-foreground')}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </AgentPanel>
  );
}
