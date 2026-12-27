import { useId, type ReactNode } from 'react';
import { SettingsCard } from '@/components/shared/settings-card';

interface StrategySectionProps {
  title: string;
  description?: string;
  phone: boolean;
  testId?: string;
  children: ReactNode;
}

export function StrategySection({ title, description, phone, testId, children }: StrategySectionProps) {
  const titleId = useId();
  if (!phone) return <SettingsCard title={title} description={description} testId={testId}>{children}</SettingsCard>;
  return (
    <section aria-labelledby={titleId} className="min-w-0 space-y-3" data-testid={testId}>
      <h2 id={titleId} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}
