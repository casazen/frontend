import { useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { rememberOpener } from '@/components/shared/detail-drawer/detail-opener';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { EntryPanel, EntrySheet } from '../components/entry-panel';
import { EntryTile } from '../components/entry-tile';
import { CARD_BUTTON, CARD_NOTE, CARD_TEXT, MarketplaceCard } from '../components/marketplace-card';
import { MarketplaceRow } from '../components/marketplace-list';

interface AddonShellProps {
  testId: string;
  name: string;
  text: string;
  note: ReactNode;
  /** The second line of the row of a phone: the price or what is left, and what can be done. */
  summary: string;
  /** «Dettagli» on the card of a computer: the same panel of the phone. */
  details?: boolean;
  pill?: ReactNode;
  more?: ReactNode;
  actions?: ReactNode;
}

/** A module or a top-up: a card on a computer; on a phone a row that opens a screen with the same words and the same buttons. */
export function AddonShell({ testId, name, text, note, summary, details = false, pill, more, actions }: AddonShellProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);

  const show = (event: MouseEvent<HTMLElement>) => {
    rememberOpener(event.currentTarget);
    setOpen(true);
  };

  return (
    <>
      {isPhone ? (
        <MarketplaceRow testId={testId} openTestId={`${testId}-open`} name={name} detail={summary} trailing={pill} onOpen={show} />
      ) : (
        <MarketplaceCard
          testId={testId}
          tile={<EntryTile name={name} brand={false} />}
          name={name}
          pill={pill}
          actions={
            details ? (
              <>
                {actions}
                <Button type="button" variant="outline" size="sm" className={CARD_BUTTON} onClick={show} aria-label={t('marketplace.card.detailsAria', { name })} data-testid={`${testId}-details`}>
                  {t('marketplace.card.details')}
                </Button>
              </>
            ) : actions
          }
        >
          <p className={CARD_TEXT}>{text}</p>
          <div className={CARD_NOTE}>{note}</div>
          {more}
        </MarketplaceCard>
      )}
      {isPhone || details ? (
        <EntrySheet open={open} onClose={() => setOpen(false)} testId={`${testId}-sheet`}>
          <EntryPanel title={name} status={pill} action={actions}>
            {pill ? <div className="flex md:hidden">{pill}</div> : null}
            <p className={CARD_TEXT}>{text}</p>
            <div className={CARD_NOTE}>{note}</div>
            {more}
          </EntryPanel>
        </EntrySheet>
      ) : null}
    </>
  );
}
