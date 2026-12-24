import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';

export function NoteBox({ icon: Icon, tone = 'neutral', children }: { icon: LucideIcon; tone?: StatusTone; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 items-start gap-2.5 rounded-md px-3.5 py-3 text-sm ring-1 ring-inset', STATUS_TONE_CLASSES[tone])}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
