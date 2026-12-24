import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getDocumentSdi } from '@/api/fiscal-documents.api';
import { isFeatureEnabled } from '@/config/feature-flags';
import { submitVerdictOf } from '@/features/fiscal/documents/document-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useIssueFiscalDocument, useSdiChannel, useSubmitDocumentSdi } from '@/queries/use-fiscal-documents';
import type { FiscalDocumentDetail } from '@/types';
import type { PanelOutcome } from '../panel-context';

/** Issues the draft and, where CasaZen sends for this issuer, hands it to the SDI. A second try after a lost send never issues again. */
export function useIssueAndSend(document: Pick<FiscalDocumentDetail, 'kind' | 'number'> | undefined) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const issue = useIssueFiscalDocument();
  const send = useSubmitDocumentSdi();
  const issued = useRef<{ id: string; number: string | null } | null>(null);
  const electronic = isFeatureEnabled(flags, 'sdiSubmission') && document?.kind !== 'Receipt';
  const channelChoice = isFeatureEnabled(flags, 'sdiChannelChoice');
  const channel = useSdiChannel(electronic && channelChoice);
  const sends = electronic && (!channelChoice || channel.data?.channel === 'CasaZen');

  const run = async (documentId: string): Promise<PanelOutcome> => {
    if (issued.current?.id !== documentId) {
      const change = await issue.mutateAsync({ documentId });
      issued.current = { id: documentId, number: change?.number ?? document?.number ?? null };
    }
    const { number } = issued.current;
    const title = number ? t('fiscalDocuments.issue.doneNumbered', { number }) : t('fiscalDocuments.issue.done');
    if (!sends) return { title };
    const state = await getDocumentSdi(documentId, 'guest');
    if (!state.canSubmit) return { title };
    if (state.sandbox) return { title, body: t('panels.invoice.sandbox') };
    const verdict = submitVerdictOf(await send.mutateAsync({ documentId, scope: 'guest' }));
    return { title, body: t(`fiscalDocuments.sdi.verdict.${verdict}`) };
  };

  const messageOf = (known: string | undefined): string | undefined => (issued.current ? [t('panels.invoice.issuedNotSent'), known].filter(Boolean).join(' ') : known);

  return { run, sends, messageOf };
}
