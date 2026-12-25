import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';

/** On a phone a long list starts short, with a button for the rest. */
export function useShortList<Row>(rows: readonly Row[], onPhone: number, showAll: string): { shown: readonly Row[]; more: ReactNode } {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [all, setAll] = useState(false);
  if (!isPhone || rows.length <= onPhone) return { shown: rows, more: null };
  return {
    shown: all ? rows : rows.slice(0, onPhone),
    more: (
      <div className="px-3.5 pb-3.5 pt-2">
        <Button type="button" variant="outline" className="min-h-12 w-full" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('agents.health.showFewer') : showAll}
        </Button>
      </div>
    ),
  };
}
