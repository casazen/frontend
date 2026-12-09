import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { marketingMediaApi, type MarketingMediaItem } from '@/api/marketing-media.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { marketingErrorText } from '../marketing-error';
import { PROMO_FORMATS, PROMO_SIZE, PROMO_TEMPLATES, drawPromo, type PromoFormat, type PromoTemplate } from './promo-canvas';

interface PromoMakerProps {
  brandColor: string;
  backgrounds: string[];
  propertyId: string | null;
  onCreated: (item: MarketingMediaItem) => void;
}

type Background = { url: string; image: ImageBitmap | HTMLImageElement } | null;

async function loadBackground(url: string): Promise<ImageBitmap | HTMLImageElement> {
  const blob = await marketingMediaApi.image(url);
  if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasUnsupported(): boolean {
  try {
    return document.createElement('canvas').getContext('2d') === null;
  } catch {
    return true;
  }
}

function canvasJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas export failed'))), 'image/jpeg', 0.9);
  });
}

export function PromoMaker({ brandColor, backgrounds, propertyId, onCreated }: PromoMakerProps) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [template, setTemplate] = useState<PromoTemplate>('discount');
  const [format, setFormat] = useState<PromoFormat>('portrait');
  const [chosenColor, setColor] = useState<string | null>(null);
  const color = chosenColor ?? brandColor;
  const [headline, setHeadline] = useState(() => t('marketingMedia.promo.defaults.discount'));
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [background, setBackground] = useState<Background>(null);
  const [loadingBackground, setLoadingBackground] = useState<string | null>(null);
  const [unsupported] = useState(canvasUnsupported);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d') ?? null;
    if (!element || !context) return;
    const size = PROMO_SIZE[format];
    element.width = size.width;
    element.height = size.height;
    drawPromo(context, { template, format, color, headline, title, subtitle }, background?.image ?? null);
  }, [template, format, color, headline, title, subtitle, background]);

  const chooseTemplate = (next: PromoTemplate) => {
    if (headline === t(`marketingMedia.promo.defaults.${template}`)) setHeadline(t(`marketingMedia.promo.defaults.${next}`));
    setTemplate(next);
  };

  const chooseBackground = async (url: string | null) => {
    if (url === null || url === background?.url) {
      setBackground(null);
      return;
    }
    setLoadingBackground(url);
    try {
      setBackground({ url, image: await loadBackground(url) });
    } catch {
      toast.error(t('marketingMedia.promo.backgroundError'));
    } finally {
      setLoadingBackground(null);
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!canvas.current) throw new Error('canvas missing');
      const blob = await canvasJpeg(canvas.current);
      const name = [headline, title].map((part) => part.trim()).filter(Boolean).join(' – ') || t(`marketingMedia.promo.templates.${template}`);
      return marketingMediaApi.upload(blob, 'promo', { fileName: 'grafica.jpg', title: name.slice(0, 200), propertyId });
    },
    onSuccess: (item) => {
      toast.success(t('marketingMedia.promo.saved'));
      onCreated(item);
    },
    onError: (failure) => toast.error(marketingErrorText(failure, t)),
  });

  if (unsupported) return <Alert variant="warning">{t('marketingMedia.promo.unsupported')}</Alert>;

  const empty = !headline.trim() && !title.trim() && !subtitle.trim();

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-testid="promo-maker">
      <div className="space-y-3">
        <Segmented
          label={t('marketingMedia.promo.template')}
          value={template}
          onValueChange={chooseTemplate}
          options={PROMO_TEMPLATES.map((value) => ({ value, label: t(`marketingMedia.promo.templates.${value}`), testId: `promo-template-${value}` }))}
        />
        <Segmented
          label={t('marketingMedia.promo.format')}
          value={format}
          onValueChange={setFormat}
          options={PROMO_FORMATS.map((value) => ({ value, label: t(`marketingMedia.promo.formats.${value}`), testId: `promo-format-${value}` }))}
        />
        <div className="space-y-1">
          <Label htmlFor="promo-headline">{t('marketingMedia.promo.headline')}</Label>
          <Input id="promo-headline" value={headline} maxLength={40} onChange={(event) => setHeadline(event.target.value)} data-testid="promo-headline" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="promo-title">{t('marketingMedia.promo.title')}</Label>
          <Input id="promo-title" value={title} maxLength={80} placeholder={t('marketingMedia.promo.titlePlaceholder')} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="promo-subtitle">{t('marketingMedia.promo.subtitle')}</Label>
          <Input id="promo-subtitle" value={subtitle} maxLength={120} placeholder={t('marketingMedia.promo.subtitlePlaceholder')} onChange={(event) => setSubtitle(event.target.value)} />
        </div>
        <div className="flex items-center gap-3">
          <Label htmlFor="promo-color">{t('marketingMedia.promo.color')}</Label>
          <input id="promo-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-9 w-14 cursor-pointer rounded border border-input bg-background" />
        </div>
        {backgrounds.length > 0 ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t('marketingMedia.promo.background')}</legend>
            <ul className="flex flex-wrap gap-2">
              <li>
                <button
                  type="button"
                  aria-pressed={background === null}
                  onClick={() => void chooseBackground(null)}
                  className={cn('grid size-14 place-items-center rounded-lg text-[11px] font-medium ring-2 ring-offset-2 ring-offset-background', background === null ? 'ring-primary' : 'ring-transparent')}
                  style={{ backgroundColor: color, color: '#fff' }}
                >
                  {t('marketingMedia.promo.noBackground')}
                </button>
              </li>
              {backgrounds.slice(0, 24).map((url, index) => (
                <li key={url}>
                  <button
                    type="button"
                    aria-pressed={background?.url === url}
                    aria-busy={loadingBackground === url}
                    aria-label={t('marketingMedia.promo.backgroundPhoto', { number: index + 1 })}
                    onClick={() => void chooseBackground(url)}
                    className={cn('block size-14 overflow-hidden rounded-lg ring-2 ring-offset-2 ring-offset-background', background?.url === url ? 'ring-primary' : 'ring-transparent opacity-80 hover:opacity-100')}
                  >
                    <img src={url} alt="" loading="lazy" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}
        <Button type="button" disabled={save.isPending || empty} onClick={() => save.mutate()} data-testid="promo-save">
          <Save aria-hidden="true" className="size-4" />
          {save.isPending ? t('marketingMedia.promo.saving') : t('marketingMedia.promo.save')}
        </Button>
      </div>
      <div className="space-y-1">
        <canvas
          ref={canvas}
          role="img"
          aria-label={t('marketingMedia.promo.previewLabel')}
          className="w-full rounded-xl border border-border bg-muted"
          data-testid="promo-canvas"
        />
        <p className="text-xs text-foreground/65">{t('marketingMedia.promo.size', PROMO_SIZE[format])}</p>
      </div>
    </div>
  );
}
