import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SERVICE_REQUESTS_KEY } from '@/queries/use-service-requests';
import { REQUEST_PHOTO_MAX, REQUEST_PHOTO_TYPES, sendRequestPhotos, sortRequestPhotos } from './pending-photos';

/** Adds the host's optional photos to a request already sent, also when they did not go with it. */
export function AddRequestPhotos({ requestId, sent }: { requestId: string; sent: number }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);

  const send = async (files: File[]) => {
    const { accepted, problems } = sortRequestPhotos(files, REQUEST_PHOTO_MAX - sent, t);
    if (problems.length > 0) toast.error(problems.join(' '));
    if (accepted.length === 0) return;
    setSending(true);
    const left = await sendRequestPhotos(requestId, 'host', accepted);
    setSending(false);
    if (left.length > 0) toast.error(t('requestPhotos.addFailed', { count: left.length }));
    if (left.length < accepted.length) await queryClient.invalidateQueries({ queryKey: [SERVICE_REQUESTS_KEY] });
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" loading={sending} onClick={() => input.current?.click()} data-testid="request-photos-add-later">
        <Plus aria-hidden="true" className="size-4" />
        {t('requestPhotos.add')}
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={REQUEST_PHOTO_TYPES.join(',')}
        data-testid="request-photos-later-input"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void send(files);
        }}
      />
    </>
  );
}
