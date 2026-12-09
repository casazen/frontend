import type { RefObject } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { useGuestTouristTax } from '@/queries/use-checkin';
import type { PublicCheckInContextDto, PublicTouristTax } from '@/types/public-checkin.types';
import { guestTaxOutlook, isShownOnCompletedCheckIn } from '../lib/tourist-tax-model';
import { TouristTaxStep } from '../tourist-tax-step';

export function CheckInReceipt({ accessCode, submitted, receiptHeading, context, next, taxView, taxRead, token }: {
  accessCode?: string | null;
  submitted: boolean;
  receiptHeading: RefObject<HTMLHeadingElement | null>;
  context: PublicCheckInContextDto;
  next?: { href: string; label: string };
  taxView: PublicTouristTax | null;
  taxRead: ReturnType<typeof useGuestTouristTax>;
  token: string;
}) {
  const { t } = useTranslation();
  const taxStillToSay = taxView !== null && isShownOnCompletedCheckIn(guestTaxOutlook(taxView));
  const taxToPay = taxView !== null && guestTaxOutlook(taxView) === 'payable';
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
      {taxStillToSay && (
        <Card className="mx-auto w-full max-w-2xl rounded-[20px]" data-testid="checkin-completed-tourist-tax">
          <CardHeader>
            <CardTitle>{t('checkin.touristTax.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            <TouristTaxStep token={token} view={taxView} refetch={taxRead.refetch} fetching={taxRead.isFetching} completed />
          </CardContent>
        </Card>
      )}
    </>
  );
}
