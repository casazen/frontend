import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export function PropertyCode({ code, className }: { code?: string | null; className?: string }) {
  const { t } = useTranslation();
  if (!code) return null;
  return (
    <span
      className={cn('inline-flex h-5 shrink-0 items-center rounded-[4px] border border-[var(--stone-300)] bg-[var(--stone-100)] px-1.5 font-mono text-[0.6875rem] font-bold leading-none', className)}
      title={t('propertySheet.shortCode')}
    >
      {code}
    </span>
  );
}
