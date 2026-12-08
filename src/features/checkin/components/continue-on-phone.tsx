import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Smartphone } from 'lucide-react';
import { useQrDataUrl } from '@/lib/qr-print-sheet';
import { isPhone, phoneHandoffUrl } from '../lib/phone-handoff';

function handoffUrlForThisDevice(): string {
  if (typeof window === 'undefined' || isPhone(window)) return '';
  return phoneHandoffUrl(window.location.href);
}

export function ContinueOnPhone() {
  const { t } = useTranslation();
  const titleId = useId();
  const [url] = useState(handoffUrlForThisDevice);
  const image = useQrDataUrl(url);

  if (url === '') return null;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 @xl:flex-row @xl:items-center"
      data-testid="checkin-continue-on-phone">
      <div className="mx-auto shrink-0 rounded-lg border bg-white p-2 @xl:mx-0">
        {image ? (
          <img src={image} alt={t('checkin.continueOnPhone.qrAlt')} width={160} height={160} className="size-40" data-testid="checkin-continue-on-phone-qr" />
        ) : (
          <div className="size-40 animate-pulse rounded bg-muted" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 space-y-1.5">
        <h3 id={titleId} className="flex items-center gap-2 text-base font-semibold">
          <Smartphone aria-hidden="true" className="size-4 shrink-0" />
          {t('checkin.continueOnPhone.title')}
        </h3>
        <p className="text-sm">{t('checkin.continueOnPhone.body')}</p>
        <p className="text-sm text-muted-foreground">{t('checkin.continueOnPhone.note')}</p>
      </div>
    </section>
  );
}
