import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AlloggiatiGuestRowDto } from '@/types/alloggiati.types';
import { guestNameOf, isGuestComplete } from './guest-rows';

/** One guest of the stay on a line: who, and whether the data is complete. */
export function GuestRow({ row, onOpen }: { row: AlloggiatiGuestRowDto; onOpen?: () => void }) {
  const { t } = useTranslation();
  const complete = isGuestComplete(row);
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-lg border px-3.5 py-2" data-testid="panel-guest-row">
      <div className="min-w-0 flex-1">
        <p className="font-semibold wrap-anywhere">{guestNameOf(row) || t('panels.guests.guestNumber', { number: row.position + 1 })}</p>
        <p className="text-sm text-muted-foreground wrap-anywhere">{[t(`checkin.guestKind.${row.type}`), row.citizenship].filter(Boolean).join(' · ')}</p>
      </div>
      {complete ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-success-foreground"><Check aria-hidden="true" className="size-4" />{t('panels.guests.complete')}</span>
        : <span className="text-sm font-semibold text-danger-foreground">{t('panels.guests.toComplete')}</span>}
      {onOpen ? <Button type="button" variant="ghost" className="min-h-11" onClick={onOpen}>{t('panels.guests.edit')}</Button> : null}
    </div>
  );
}
