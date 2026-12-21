import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useElementSize } from '@/features/site-maps/components/use-element-size';
import { cn } from '@/lib/utils';

interface VetrinaPreviewPanelProps {
  bookingSitePath: string;
  publicUrl?: string;
}

const MOBILE_PREVIEW_WIDTH = 390;
const MOBILE_PREVIEW_HEIGHT = 720;

function PhonePreview({ path }: { path: string }) {
  const { t } = useTranslation();
  const [frame, size] = useElementSize<HTMLDivElement>();
  const scale = size.w ? Math.min(1, size.w / MOBILE_PREVIEW_WIDTH) : 1;
  return (
    <div
      ref={frame}
      className="mb-4 w-full overflow-hidden rounded-[2rem] border-8 border-zinc-900 bg-zinc-900"
      data-testid="vetrina-mobile-frame"
      style={{ maxWidth: MOBILE_PREVIEW_WIDTH + 16 }}
    >
      <div style={{ height: MOBILE_PREVIEW_HEIGHT * scale }}>
        <iframe
          title={t('directBooking.previewIframeTitle')}
          src={path}
          width={MOBILE_PREVIEW_WIDTH}
          height={MOBILE_PREVIEW_HEIGHT}
          style={{ transform: `scale(${scale})` }}
          className="block max-w-none origin-top-left border-0 bg-background"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </div>
  );
}

export function VetrinaPreviewPanel({ bookingSitePath, publicUrl }: VetrinaPreviewPanelProps) {
  const { t } = useTranslation();
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const absoluteUrl = publicUrl ?? `${window.location.origin}${bookingSitePath}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="vetrina-preview-panel">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 pb-1">
        <span className="sr-only font-semibold sm:not-sr-only">{t('directBooking.previewGuest')}</span>
        <div className="flex flex-wrap items-center justify-between gap-2 max-sm:w-full">
          <div role="group" aria-label={t('directBooking.previewTitle')} className="flex gap-2">
            <Button
              type="button"
              variant={device === 'desktop' ? 'default' : 'outline'}
              size="sm"
              className="size-11 p-0"
              aria-pressed={device === 'desktop'}
              onClick={() => setDevice('desktop')}
              aria-label={t('directBooking.previewDesktop')}
            >
              <Monitor className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant={device === 'mobile' ? 'default' : 'outline'}
              size="sm"
              className="size-11 p-0"
              aria-pressed={device === 'mobile'}
              onClick={() => setDevice('mobile')}
              aria-label={t('directBooking.previewMobile')}
            >
              <Smartphone className="h-4 w-4" />
            </Button>
          </div>
          <a
            href={absoluteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted"
          >
            {t('directBooking.openSite')}
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      <div
        className={cn(
          'min-h-0 flex-1',
          device === 'mobile'
            ? 'flex items-start justify-center overflow-y-auto bg-muted/30 py-2 sm:p-4'
            : 'relative overflow-hidden rounded-md border bg-muted/20',
        )}
        data-device-preview={device}
      >
        {device === 'mobile' ? (
          <PhonePreview path={bookingSitePath} />
        ) : (
          <iframe
            title={t('directBooking.previewIframeTitle')}
            src={bookingSitePath}
            className="absolute inset-0 h-full w-full border-0 bg-background"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        )}
      </div>
    </div>
  );
}
