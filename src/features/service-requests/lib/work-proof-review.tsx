import { useTranslation } from 'react-i18next';
import { DeskNotice, DeskQuote } from '@/components/shared/desk/desk';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { deskTime } from '@/lib/desk-when';
import type { ServiceRequest, WorkProofFields } from '@/types/service-request';
import { DeskPhotos } from './request-photos';
import { checklistLabel, hasWorkProof, workProofStatus } from './work-proof';

type ReviewedRequest = Pick<ServiceRequest, 'category' | 'serviceName' | 'completionNotes'> & WorkProofFields;

export function WorkProofReview({ request, showItems = true, testId }: { request: ReviewedRequest; showItems?: boolean; testId: string }) {
  const { t, i18n } = useTranslation();
  const proof = workProofStatus(request);
  const photos = request.workPhotos ?? [];
  const report = request.completionNotes?.trim();

  return (
    <div className="space-y-1.5">
      {hasWorkProof(request) ? null : (
        <DeskNotice tone="danger" title={t('workProof.missing.title')} testId="work-proof-missing">
          {t('workProof.missing.body')}
        </DeskNotice>
      )}
      {proof ? <p className="text-sm">{t(proof.openItems.length === 0 ? 'requestDesk.listDone' : 'requestDesk.listPartly', { done: proof.done, total: proof.items.length })}</p> : null}
      {proof && showItems ? (
        <ul className="list-disc space-y-0.5 ps-5 text-sm">
          {proof.items.map((item) => (
            <li key={item.id}>
              {checklistLabel(item, t)}
              {!item.done ? (
                <span className="font-semibold text-warning-foreground"> · {t('workProof.itemOpen')}</span>
              ) : item.doneAt ? (
                <span className="text-muted-foreground"> · {t('requestDesk.host.doneAt', { time: deskTime(item.doneAt, i18n.language) })}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <DeskPhotos
        photos={photos.map((photo) => ({ id: photo.id, url: photo.url, caption: t(photo.phase === 'Before' ? 'requestDesk.before' : 'requestDesk.after') }))}
        title={t('interventions.photos.title')}
        description={requestTitle(request, t)}
        testId={testId}
      />
      {report ? <DeskQuote>{report}</DeskQuote> : null}
    </div>
  );
}
