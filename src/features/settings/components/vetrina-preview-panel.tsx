import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { useElementSize } from '@/features/site-maps/components/use-element-size';
import { PHONE_QUERY } from '@/hooks/use-media-query';
import { formatMoney } from '@/lib/money-format';
import { cn } from '@/lib/utils';
import type { Property } from '@/types';

type PreviewDevice = 'desktop' | 'mobile';

interface VetrinaPreviewPanelProps {
  bookingSitePath: string;
  publicUrl: string;
  property?: Pick<Property, 'name' | 'city' | 'maxGuests' | 'bedrooms' | 'nightlyRate' | 'currency'> | null;
}

const MOBILE_PREVIEW_WIDTH = 390;
const MOBILE_PREVIEW_HEIGHT = 720;
// Wide enough for the computer layout of the site: at the width of the card it would show the phone one.
const DESKTOP_PREVIEW_WIDTH = 1280;
const DESKTOP_PREVIEW_HEIGHT = 1180;
const IFRAME_SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups';

function ScaledPreview({ path, width, height }: { path: string; width: number; height: number }) {
  const { t } = useTranslation();
  const [frame, size] = useElementSize<HTMLDivElement>();
  const scale = size.w ? Math.min(1, size.w / width) : 1;
  return (
    <div ref={frame} className="w-full overflow-hidden" style={{ height: height * scale }}>
      <iframe
        title={t('directBooking.previewIframeTitle')}
        src={path}
        width={width}
        height={height}
        style={{ transform: `scale(${scale})` }}
        className="block max-w-none origin-top-left border-0 bg-background"
        sandbox={IFRAME_SANDBOX}
      />
    </div>
  );
}

export function VetrinaPreviewPanel({ bookingSitePath, publicUrl, property }: VetrinaPreviewPanelProps) {
  const { t, i18n } = useTranslation();
  const [device, setDevice] = useState<PreviewDevice>(() => (window.matchMedia?.(PHONE_QUERY).matches ? 'mobile' : 'desktop'));

  return (
    <Card className="flex min-w-0 flex-col overflow-hidden" data-testid="vetrina-preview-panel">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-5 py-2.5">
        <h2 className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
          {t('directBooking.previewOf', { name: property?.name ?? t('directBooking.previewWholeSite') })}
        </h2>
        <Segmented<PreviewDevice>
          label={t('directBooking.previewTitle')}
          value={device}
          onValueChange={setDevice}
          options={[
            { value: 'desktop', label: <span className="sr-only">{t('directBooking.previewDesktop')}</span>, icon: Monitor },
            { value: 'mobile', label: <span className="sr-only">{t('directBooking.previewMobile')}</span>, icon: Smartphone },
          ]}
        />
      </div>
      <div className="flex flex-col gap-3.5 px-5 py-4">
        <div data-device-preview={device} className={cn(device === 'desktop' ? 'overflow-hidden rounded-xl border bg-muted' : 'flex justify-center')}>
          {device === 'mobile' ? (
            <div
              className="w-full overflow-hidden rounded-[2rem] border-8 border-[color:var(--ink-700)] bg-[color:var(--ink-700)]"
              data-testid="vetrina-mobile-frame"
              style={{ maxWidth: MOBILE_PREVIEW_WIDTH + 16 }}
            >
              <ScaledPreview path={bookingSitePath} width={MOBILE_PREVIEW_WIDTH} height={MOBILE_PREVIEW_HEIGHT} />
            </div>
          ) : (
            <ScaledPreview path={bookingSitePath} width={DESKTOP_PREVIEW_WIDTH} height={DESKTOP_PREVIEW_HEIGHT} />
          )}
        </div>
        {property ? (
          <div className="space-y-0.5">
            <p className="font-semibold">{[property.name, property.city].filter(Boolean).join(' · ')}</p>
            <p className="text-sm">
              {t('directBooking.capacity', {
                guests: t('directBooking.guestCount', { count: property.maxGuests }),
                bedrooms: t('directBooking.bedroomCount', { count: property.bedrooms }),
                price: formatMoney(property.nightlyRate, property.currency, i18n.language, t),
              })}
            </p>
          </div>
        ) : null}
        <Button asChild size="sm" className="self-start">
          <a href={publicUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" aria-hidden />
            {t(property ? 'directBooking.openPage' : 'directBooking.openSite')}
          </a>
        </Button>
        <p className="text-xs text-muted-foreground">{t('directBooking.selectPropertyHint')}</p>
      </div>
    </Card>
  );
}
