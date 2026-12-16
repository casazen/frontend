import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface VetrinaPreviewPanelProps {
  bookingSitePath: string;
  publicUrl?: string;
}

const MOBILE_PREVIEW_WIDTH = 390;
const MOBILE_PREVIEW_HEIGHT = 720;

export function VetrinaPreviewPanel({ bookingSitePath, publicUrl }: VetrinaPreviewPanelProps) {
  const { t } = useTranslation();
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const absoluteUrl = publicUrl ?? `${window.location.origin}${bookingSitePath}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="vetrina-preview-panel">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 pb-1">
        <span className="font-semibold">{t('directBooking.previewGuest')}</span>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden gap-1 md:flex">
            <Button
              type="button"
              variant={device === 'desktop' ? 'default' : 'outline'}
              size="sm"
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
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted"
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
            ? 'flex items-start justify-center overflow-y-auto bg-muted/30 p-4 md:p-6'
            : 'relative overflow-hidden rounded-md border bg-muted/20',
        )}
        data-device-preview={device}
      >
        {device === 'mobile' ? (
          <div
            className="mb-4 max-w-full shrink-0 overflow-hidden rounded-[2.5rem] border-[10px] border-zinc-900 bg-zinc-900 shadow-2xl"
            data-testid="vetrina-mobile-frame"
            style={{ width: MOBILE_PREVIEW_WIDTH }}
          >
            <iframe
              title={t('directBooking.previewIframeTitle')}
              src={bookingSitePath}
              width={MOBILE_PREVIEW_WIDTH}
              height={MOBILE_PREVIEW_HEIGHT}
              className="block w-full border-0 bg-background"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            />
          </div>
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
