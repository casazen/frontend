import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AgentCard } from '../components/agent-parts';

export function ResultCard({ title, testId, open, action, children }: { title: string; testId: string; open?: { to: string; label: string }; action?: ReactNode; children: ReactNode }) {
  return (
    <AgentCard title={title} testId={testId}>
      {children}
      <div className="mt-4 flex flex-wrap gap-2 max-md:*:flex-1">
        {open ? <Button asChild variant="outline" className="min-h-11"><Link to={open.to}>{open.label}</Link></Button> : null}
        {action}
      </div>
    </AgentCard>
  );
}

export function ResultLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-2">
      <Skeleton className="h-10" /><Skeleton className="h-10" />
      <span className="sr-only">{t('agents.loading')}</span>
    </div>
  );
}

export const NothingHere = ({ children }: { children: string }) => <p className="text-sm text-(--stone-700)">{children}</p>;
