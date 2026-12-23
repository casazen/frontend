import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { guestSessionApi } from '@/api/guest-session.api';
import { Button } from '@/components/ui/button';
import type { GuestSession } from '@/types';

export function GuestAccessCodeSection({ session, bookingCode }: { session: GuestSession; bookingCode: string }) {
  const { t } = useTranslation();
  const headingId = useId();
  const [code, setCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'unavailable' | 'error' | null>(null);

  const showCode = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const response = await guestSessionApi.getAccessCode(session.accessToken, bookingCode);
      setCode(response?.accessCode ?? null);
      if (!response?.accessCode) setStatus('unavailable');
    } catch {
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby={headingId} className="ga-card space-y-3 rounded-lg border bg-card p-4 sm:p-5">
      <h3 id={headingId} className="ga-card__title text-lg font-semibold">{t('checkin.access.code_title')}</h3>
        {code ? (
          <p aria-live="polite" className="break-all rounded-xl bg-muted p-4 text-center font-mono text-3xl font-bold">{code}</p>
        ) : (
          <>
            <Button type="button" variant="outline" loading={loading} onClick={() => void showCode()}>
              {t('checkin.access.showCode')}
            </Button>
            {status && <p role="status" className="text-sm text-muted-foreground">{t(`checkin.access.${status}`)}</p>}
          </>
        )}
    </section>
  );
}
