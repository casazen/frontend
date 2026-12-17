import type { RefObject } from 'react';
import { useState } from 'react';
import { Check, CheckCircle2, Copy, Wifi } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { useGuestTouristTax } from '@/queries/use-checkin';
import type { PublicCheckInContextDto, PublicTouristTax } from '@/types/public-checkin.types';
import { guestTaxOutlook, isShownOnCompletedCheckIn } from '../lib/tourist-tax-model';
import { TouristTaxStep } from '../tourist-tax-step';
import type { CheckInFrameInfo } from './checkin-redesign-frame';

export function CheckInReceipt({ accessCode, submitted, receiptHeading, context, next, taxView, taxRead, token, frame }: {
  accessCode?: string | null;
  submitted: boolean;
  receiptHeading: RefObject<HTMLHeadingElement | null>;
  context: PublicCheckInContextDto;
  next?: { href: string; label: string };
  taxView: PublicTouristTax | null;
  taxRead: ReturnType<typeof useGuestTouristTax>;
  token: string;
  frame?: CheckInFrameInfo;
}) {
  const { t } = useTranslation();
  const taxStillToSay = taxView !== null && isShownOnCompletedCheckIn(guestTaxOutlook(taxView));
  const taxToPay = taxView !== null && guestTaxOutlook(taxView) === 'payable';
  const tax = taxStillToSay && (
    <Card className="mx-auto w-full max-w-2xl rounded-[20px]" data-testid="checkin-completed-tourist-tax">
      <CardHeader>
        <CardTitle>{t('checkin.touristTax.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <TouristTaxStep token={token} view={taxView} refetch={taxRead.refetch} fetching={taxRead.isFetching} completed />
      </CardContent>
    </Card>
  );
  if (frame) {
    return (
      <div className="ck-done">
        <section className="ck-done-hero">
          <span className="ck-done-icon"><Check aria-hidden="true" /></span>
          <h1 ref={receiptHeading} tabIndex={-1}>{submitted ? t('checkin.redesign.doneTitle') : t('checkin.alreadyCompletedTitle')}</h1>
          <p>{t('checkin.redesign.doneText', { host: frame.hostName })}</p>
        </section>
        {accessCode && (
          <section className="ck-done-card" aria-labelledby="ck-door-code">
            <h2 id="ck-door-code">{t('checkin.identity.result.ok.codeLabel')}</h2>
            <p className="ck-door-code" data-testid="checkin-completed-access-code">{accessCode}</p>
          </section>
        )}
        {frame.wifi && <WifiCard text={frame.wifi} />}
        {tax}
        {next && <Link to={next.href} className="ck-done-next" data-testid="checkin-success-next">{next.label}</Link>}
      </div>
    );
  }
  return (
    <>
      <Card className="mx-auto w-full max-w-2xl rounded-[20px] text-center">
        <CardContent className="pt-10 pb-8 space-y-4">
          <CheckCircle2 aria-hidden="true" className="h-16 w-16 text-green-600 mx-auto" />
          <h1 ref={receiptHeading} tabIndex={-1} className="text-2xl font-bold outline-none">
            {submitted ? t('checkin.successTitle') : t('checkin.alreadyCompletedTitle')}
          </h1>
          <p className="text-muted-foreground">
            {submitted ? t('checkin.successDescription') : t('checkin.alreadyCompletedDescription')}
          </p>
          {context.propertyName && <p className="text-sm font-medium">{context.propertyName}</p>}
          {accessCode && (
            <section className="space-y-2" aria-label={t('checkin.identity.result.ok.codeLabel')}>
              <h2 className="font-medium">{t('checkin.identity.result.ok.codeLabel')}</h2>
              <p className="break-all rounded-xl bg-muted p-4 font-mono text-3xl font-bold" data-testid="checkin-completed-access-code">{accessCode}</p>
            </section>
          )}
          {next && (
            <Button asChild variant={taxToPay ? 'outline' : 'default'} className="h-auto min-h-11 w-full whitespace-normal py-2 sm:w-auto">
              <Link to={next.href} data-testid="checkin-success-next">{next.label}</Link>
            </Button>
          )}
        </CardContent>
      </Card>
      {tax}
    </>
  );
}

function WifiCard({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <section className="ck-wifi" aria-labelledby="ck-wifi-title">
      <Wifi aria-hidden="true" />
      <div>
        <h2 id="ck-wifi-title">{t('checkin.redesign.wifi')}</h2>
        <p>{text}</p>
      </div>
      {navigator.clipboard && (
        <button type="button" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true)); }}>
          <Copy aria-hidden="true" />{copied ? t('checkin.redesign.copied') : t('checkin.redesign.copy')}
        </button>
      )}
    </section>
  );
}
