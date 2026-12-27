import { Download } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { agentsApi } from '@/api/agents.api';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import type { AgentRunStep } from '@/types/agents.types';
import { LINK_BUTTON } from '../components/agent-looks';
import { linkOf, receiptOf, type AgentReceipt, type ProofLink } from './proof-model';

const NAMES = {
  booking: 'agents.results.bookings.openOne', photo: 'agents.run.proofPhoto', proof: 'agents.run.proof', home: 'agents.results.home.open', calendar: 'agents.results.pages.calendar', guide: 'agents.results.pages.guide',
  prices: 'agents.results.pages.prices', homeData: 'agents.results.pages.homeData', homeActivation: 'agents.results.pages.homeActivation', homeDocuments: 'agents.results.pages.homeDocuments',
  homeChannels: 'agents.results.pages.homeChannels', payment: 'agents.results.pages.payment',
  campaigns: 'agents.results.pages.campaigns', guestGroups: 'agents.results.pages.guestGroups', approvals: 'agents.results.pages.approvals',
} as const satisfies Record<ProofLink['label'], string>;

/** What proves a step: the page it worked on, a photo, or the receipt a site gave. */
export function StepProof({ proof, receipts }: { proof: AgentRunStep['proof']; receipts: boolean }) {
  const { t } = useTranslation();
  const links = proof.flatMap((one) => linkOf(one) ?? []);
  const files = receipts ? proof.flatMap((one) => receiptOf(one) ?? []) : [];
  if (links.length + files.length === 0) return null;
  return (
    <ul role="list" className="flex flex-wrap gap-x-4">
      {links.map(({ url, label }, position) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>
            {t(NAMES[label], { number: position + 1 })}
          </a>
        </li>
      ))}
      {files.map((file, position) => <li key={file.fileName}><Receipt file={file} number={files.length > 1 ? position + 1 : null} /></li>)}
    </ul>
  );
}

function Receipt({ file: { connectionId, fileName }, number }: { file: AgentReceipt; number: number | null }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: () => agentsApi.portals.receipt(connectionId, fileName),
    onSuccess: (blob) => saveBlobAs(blob, fileName),
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('agents.results.receipt.error')),
  });
  return (
    <button type="button" className={`${LINK_BUTTON} gap-1.5`} disabled={download.isPending} aria-busy={download.isPending || undefined} onClick={() => download.mutate()}>
      <Download aria-hidden="true" className="size-4" />
      {number === null ? t('agents.results.receipt.download') : t('agents.results.receipt.downloadNumber', { number })}
    </button>
  );
}
