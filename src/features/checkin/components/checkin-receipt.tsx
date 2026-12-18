import type { RefObject } from 'react';
import { useState } from 'react';
import { Check, CheckCircle2, Copy, KeyRound, Wifi } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getHttpStatus } from '@/lib/api-errors';
import { isGuestPortalToken } from '@/lib/guest-portal-path';
import { useCheckInAccessCode, type useGuestTouristTax } from '@/queries/use-checkin';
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
  const door = useDoorCode(token, accessCode ?? null);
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
        {door.kind !== 'none' && (
          <section className="ck-done-card" aria-labelledby="ck-door-code" data-testid="checkin-completed-door">
            <h2 id="ck-door-code">{t('checkin.identity.result.ok.codeLabel')}</h2>
            <DoorCodeBody door={door} codeClassName="ck-door-code" plain />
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
          {door.kind !== 'none' && (
            <section className="space-y-2" aria-labelledby="checkin-door-code" data-testid="checkin-completed-door">
              <h2 id="checkin-door-code" className="font-medium">{t('checkin.identity.result.ok.codeLabel')}</h2>
              <DoorCodeBody door={door} codeClassName="break-all rounded-xl bg-muted p-4 font-mono text-3xl font-bold" />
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

type Door =
  | { kind: 'none' }
  | { kind: 'code'; code: string }
  | { kind: 'waiting'; held: string | null; portal: boolean }
  | { kind: 'failed'; retry: () => void };

function useDoorCode(token: string, returned: string | null): Door {
  const read = useCheckInAccessCode(token, returned === null);
  if (returned) return { kind: 'code', code: returned };
  if (read.data?.code) return { kind: 'code', code: read.data.code };
  if (read.data) return { kind: 'waiting', held: read.data.held, portal: isGuestPortalToken(token) };
  if (read.isError && getHttpStatus(read.error) !== 404) return { kind: 'failed', retry: () => { void read.refetch(); } };
  return { kind: 'none' };
}

function DoorCodeBody({ door, codeClassName, plain = false }: { door: Exclude<Door, { kind: 'none' }>; codeClassName: string; plain?: boolean }) {
  const { t } = useTranslation();
  if (door.kind === 'code') {
    return (
      <>
        <p className={codeClassName} data-testid="checkin-completed-access-code">{door.code}</p>
        <CopyButton text={door.code} plain={plain} />
      </>
    );
  }
  if (door.kind === 'waiting') {
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground" role="status" data-testid="checkin-completed-code-waiting">
        <KeyRound aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t(door.held === 'tourist_tax_due' ? 'checkin.doorCode.heldTouristTax' : door.portal ? 'checkin.doorCode.pending' : 'checkin.doorCode.pendingLink')}
      </p>
    );
  }
  return (
    <div className="space-y-2" role="alert">
      <p className="text-sm">{t('checkin.doorCode.error')}</p>
      <Button type="button" variant="outline" onClick={door.retry}>{t('checkin.doorCode.retry')}</Button>
    </div>
  );
}

function CopyButton({ text, plain = false }: { text: string; plain?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  if (!navigator.clipboard) return null;
  const copy = () => { void navigator.clipboard.writeText(text).then(() => setCopied(true)); };
  const label = <><Copy aria-hidden="true" />{copied ? t('checkin.redesign.copied') : t('checkin.redesign.copy')}</>;
  return plain
    ? <button type="button" className="ck-copy" onClick={copy}>{label}</button>
    : <Button type="button" variant="outline" className="min-h-11" onClick={copy}>{label}</Button>;
}

function WifiCard({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <section className="ck-wifi" aria-labelledby="ck-wifi-title">
      <Wifi aria-hidden="true" />
      <div>
        <h2 id="ck-wifi-title">{t('checkin.redesign.wifi')}</h2>
        <p>{text}</p>
      </div>
      <CopyButton text={text} plain />
    </section>
  );
}
