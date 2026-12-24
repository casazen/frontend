import { useState, type ReactNode } from 'react';
import { rememberOpener } from '@/components/shared/detail-drawer/detail-opener';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { EntryPanel, EntrySheet } from '../components/entry-panel';
import { EntryTile } from '../components/entry-tile';
import { CARD_NOTE, CARD_TEXT, MarketplaceCard } from '../components/marketplace-card';
import { MarketplaceRow } from '../components/marketplace-list';

interface AddonShellProps {
  testId: string;
  name: string;
  text: string;
  note: ReactNode;
  /** The second line of the row of a phone: the price or what is left, and what can be done. */
  summary: string;
  pill?: ReactNode;
  more?: ReactNode;
  actions?: ReactNode;
}

/** A module or a top-up: a card on a computer; on a phone a row that opens a screen with the same words and the same buttons. */
export function AddonShell({ testId, name, text, note, summary, pill, more, actions }: AddonShellProps) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);

  if (!isPhone) {
    return (
      <MarketplaceCard testId={testId} tile={<EntryTile name={name} brand={false} />} name={name} pill={pill} actions={actions}>
        <p className={CARD_TEXT}>{text}</p>
        <div className={CARD_NOTE}>{note}</div>
        {more}
      </MarketplaceCard>
    );
  }

  return (
    <>
      <MarketplaceRow
        testId={testId}
        openTestId={`${testId}-open`}
        name={name}
        detail={summary}
        trailing={pill}
        onOpen={(event) => {
          rememberOpener(event.currentTarget);
          setOpen(true);
        }}
      />
      <EntrySheet open={open} onClose={() => setOpen(false)} testId={`${testId}-sheet`}>
        <EntryPanel title={name} action={actions}>
          {pill ? <div className="flex">{pill}</div> : null}
          <p className={CARD_TEXT}>{text}</p>
          <div className={CARD_NOTE}>{note}</div>
          {more}
        </EntryPanel>
      </EntrySheet>
    </>
  );
}
