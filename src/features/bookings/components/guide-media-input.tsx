import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ApiClient } from '@/api/client';
import { Paperclip, X } from 'lucide-react';
import type { GuideContent, GuideMedia } from '@/features/guest-portal/house-guide-fields';

const fileTypes: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4' };
const mib = 1024 * 1024;

export interface GuideContentDraft {
  endpoint: string;
  content: GuideContent;
  pending: ReadonlyMap<string, File>;
  update: (content: GuideContent, added?: Map<string, File>) => void;
}

function GuideFilePreview({ file, local, endpoint }: { file: GuideMedia; local?: File; endpoint: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let preview: string | undefined;
    async function load() {
      try {
        const blob = local ?? await ApiClient.getBlob(`${endpoint}/media/${file.id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        preview = URL.createObjectURL(blob);
        setUrl(preview);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [endpoint, file.id, local, open]);

  return (
    <Dialog open={open} onOpenChange={(next) => { setUrl(''); setFailed(false); setOpen(next); }}>
      <DialogTrigger asChild>
        <button type="button" className="min-w-0 flex-1 break-all text-start underline">{file.name}</button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="break-all">{file.name}</DialogTitle>
        {failed ? <p role="alert">{t('guestPortal.host.unavailable')}</p> : !url ? <p role="status">{t('guestPortal.host.loading')}</p>
          : file.contentType === 'video/mp4' ? <video src={url} controls playsInline aria-label={file.name} className="max-h-[65vh] w-full" />
            : <img src={url} alt={file.name} className="max-h-[65vh] w-full object-contain" />}
      </DialogContent>
    </Dialog>
  );
}

export function GuideMediaInput({ section, title, endpoint, content, pending, update }: GuideContentDraft & { section: string; title: string }) {
  const { t } = useTranslation();
  const id = useId();
  const [error, setError] = useState('');
  const media = content.media.filter((item) => item.section === section);

  function add(files: File[]) {
    setError('');
    if (files.length === 0) return;
    const added = new Map<string, File>();
    const items: GuideMedia[] = [];
    let bytes = Array.from(pending.values()).reduce((size, file) => size + file.size, 0);
    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const contentType = fileTypes[extension];
      if (!contentType || !file.size || file.size > 32 * mib || file.name.length > 180) {
        setError('guestPortal.guide.fileError');
        return;
      }
      bytes += file.size;
      const mediaId = crypto.randomUUID();
      items.push({ id: mediaId, section, name: file.name, contentType });
      added.set(mediaId, file);
    }
    if (content.media.length + items.length > 24 || bytes > 64 * mib) {
      setError('guestPortal.guide.uploadLimit');
      return;
    }
    update({ ...content, media: [...content.media, ...items] }, added);
  }

  return (
    <div className="grid min-w-0 gap-2">
      {media.length > 0 && (
        <ul className="space-y-1">
          {media.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg bg-muted px-3 py-1 text-sm">
              <Paperclip aria-hidden="true" className="size-4 shrink-0" />
              <GuideFilePreview file={item} local={pending.get(item.id)} endpoint={endpoint} />
              <button type="button" className="rounded p-2" aria-label={t('guestPortal.guide.removeFile', { name: item.name })}
                onClick={() => update({ ...content, media: content.media.filter((m) => m.id !== item.id) })}>
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={id} className="text-sm font-medium">{t('guestPortal.guide.attachFiles')}<span className="sr-only"> · {title}</span></label>
      <input id={id} type="file" multiple accept=".jpg,.jpeg,.png,.webp,.mp4" className="min-w-0 w-full text-sm file:me-2 file:rounded-md file:border file:bg-background file:px-3 file:py-2"
        onChange={(event) => {
          add(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }} />
      {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
    </div>
  );
}
