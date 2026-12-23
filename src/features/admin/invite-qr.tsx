import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import { Copy, Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const QR_SIZE_PX = 640;

function useQrDataUrl(url: string): { image: string | null; failed: boolean } {
  const [dataUrl, setDataUrl] = useState<{ url: string; image: string | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 2, width: QR_SIZE_PX }).then((image) => {
      if (!cancelled) setDataUrl({ url, image });
    }).catch(() => {
      if (!cancelled) setDataUrl({ url, image: null });
    });
    return () => {
      cancelled = true;
    };
  }, [url]);
  return { image: dataUrl?.url === url ? dataUrl.image : null, failed: dataUrl?.url === url && dataUrl.image === null };
}

function printSheet(title: string, subtitle: string, image: string, url: string, popupBlocked: string) {
  const sheet = window.open('', '_blank', 'width=720,height=900');
  if (!sheet) {
    toast.error(popupBlocked);
    return;
  }
  const doc = sheet.document;
  doc.title = title;
  doc.body.style.cssText = 'font-family: system-ui, sans-serif; text-align: center; margin: 48px;';
  const heading = doc.createElement('h1');
  heading.textContent = title;
  const sub = doc.createElement('p');
  sub.textContent = subtitle;
  sub.style.cssText = 'font-size: 20px; color: #444;';
  const img = doc.createElement('img');
  img.src = image;
  img.alt = title;
  img.style.cssText = 'width: 420px; height: 420px; margin: 24px auto; display: block;';
  const link = doc.createElement('p');
  link.textContent = url;
  link.style.cssText = 'font-size: 14px; color: #666; word-break: break-all;';
  doc.body.append(heading, sub, img, link);
  img.onload = () => sheet.print();
}

interface InviteQrProps {
  testId: string;
  /** The heading of the printed sheet, and the name of the picture. */
  title: string;
  printSubtitle: string;
  url: string;
  small?: boolean;
  addressShown?: boolean;
  children: ReactNode;
}

/** A QR with what it is for beside it, and the ways to hand it out: print, picture, link. */
export function InviteQr({ testId, title, printSubtitle, url, small = false, addressShown = false, children }: InviteQrProps) {
  const { t } = useTranslation();
  const { image, failed } = useQrDataUrl(url);
  const wide = small ? undefined : 'max-md:w-full';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('admin.inviteQr.copied'));
    } catch {
      toast.error(t('admin.inviteQr.copyError'));
    }
  };

  const address = addressShown ? <p className="break-all font-mono text-xs text-muted-foreground" data-testid={`${testId}-url`}>{url}</p> : null;

  return (
    <div className="space-y-4" data-testid={testId}>
      <div className={cn('flex gap-4', small ? 'items-start' : 'items-center max-md:flex-col')}>
        <div className={cn('shrink-0 overflow-hidden rounded-md border bg-white', small ? 'size-24' : 'size-40 max-md:size-56')}>
          {image ? (
            <img src={image} alt={t('admin.inviteQr.qrAlt', { title })} className="size-full" data-testid={`${testId}-image`} />
          ) : failed ? (
            <p role="alert" className="p-2 text-xs text-destructive">{t('admin.staffInvite.qrError')}</p>
          ) : (
            <div className="size-full animate-pulse bg-muted" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 space-y-1 text-[13px]">{children}{address}</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className={wide} disabled={!image}
          onClick={() => image && printSheet(title, printSubtitle, image, url, t('admin.inviteQr.popupBlocked'))} data-testid={`${testId}-print`}>
          <Printer className="size-4" aria-hidden="true" />{t('admin.inviteQr.print')}
        </Button>
        {image ? (
          <Button asChild variant="outline" size="sm" className={wide}>
            <a href={image} download={`${testId}.png`} data-testid={`${testId}-download`}><Download className="size-4" aria-hidden="true" />{t('admin.inviteQr.download')}</a>
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" className={wide} disabled><Download className="size-4" aria-hidden="true" />{t('admin.inviteQr.download')}</Button>
        )}
        <Button type="button" variant="outline" size="sm" className={wide} onClick={() => void copy()} data-testid={`${testId}-copy`}>
          <Copy className="size-4" aria-hidden="true" />{t('admin.inviteQr.copy')}
        </Button>
      </div>
    </div>
  );
}
