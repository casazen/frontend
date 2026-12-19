import { useTranslation } from 'react-i18next';
import type { OwnerDocumentReaderState } from '@/types';
import { StatusPill, type PillTone } from './portal-parts';

const READER_TONE: Record<OwnerDocumentReaderState, PillTone> = { new: 'info', read: 'neutral', downloaded: 'success' };

export function ReaderStatePill({ state }: { state: OwnerDocumentReaderState }) {
  const { t } = useTranslation();
  return (
    <StatusPill tone={READER_TONE[state]} data-testid="owner-document-reader-state" data-state={state}>
      {t(`ownerPortal.layout.documents.state.${state}`)}
    </StatusPill>
  );
}
