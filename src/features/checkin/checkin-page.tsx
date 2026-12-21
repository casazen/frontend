import { ScanLine } from 'lucide-react';
import { isGuestPortalToken } from '@/lib/guest-portal-path';
import { FormProvider } from 'react-hook-form';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { CheckInWaitOverlay } from './components/checkin-wait-overlay';
import { formatDate } from '@/lib/utils';
import { asksSwissDocument, documentLevelsOf, type DocumentLevel } from './schemas/checkin.schema';
import { StayGuestDocumentFields } from './components/stay-guest-fields';
import { DocumentReadStep } from './components/document-read-step';
import { GuestPageFrame } from './components/guest-page-frame';
import { GuestInvoiceForm } from './guest-invoice-form';
import { CheckInConsentsStep } from './components/checkin-consents-step';
import { CheckInGuestsStep } from './components/checkin-guests-step';
import { CheckInReceipt } from './components/checkin-receipt';
import { CheckInRedesignFrame, type CheckInFrameInfo } from './components/checkin-redesign-frame';
import { CheckInStepActions } from './components/checkin-step-actions';
import { CheckInUnavailable } from './components/checkin-unavailable';
import { GuestLanguageBar } from './components/guest-language-bar';
import { STEP_CONSENTS, STEP_IDENTITY, STEP_LABEL, STEP_SCAN, STEP_TAX } from './lib/checkin-steps';
import { withoutPaymentReturn } from './lib/tourist-tax-model';
import { IdentityStep } from './identity-step';
import { TouristTaxStep } from './tourist-tax-step';
import { useGuestCheckInFlow } from './use-guest-checkin-flow';

export function CheckInPage() {
  const { token = '' } = useParams<{ token: string }>();
  const [params] = useSearchParams();
  if (isGuestPortalToken(token)) {
    const next = withoutPaymentReturn(params) ?? new URLSearchParams(params);
    next.set('page', 'checkin');
    return <Navigate replace to={`/s/${token.slice(5)}?${next}`} />;
  }
  return <GuestCheckInFlow key={token} token={token} />;
}

export function GuestCheckInFlow({ token, embedded = false, onCompleted, next, frame }: {
  token: string;
  embedded?: boolean;
  onCompleted?: () => void;
  next?: { href: string; label: string };
  frame?: CheckInFrameInfo;
}) {
  const { t } = useTranslation();
  const {
    context, isLoading, isFetching, refetch, invalidLink, completed, identityFirst, identityRedo, submitted, completedAccessCode, receiptHeading, searchParams,
    locale, chooseLanguage, languageNotSaved, languageNotLoaded,
    steps, current, stepIndex, totalSteps, stepHeading, goToStep, goNext, resumed, step, showDetails,
    taxRead, taxView, taxPaying, setTaxPaying, setTaxCannotPay, taxBlocksNext,
    identity,
    form, formElement, onSubmit, focusRequest, problemCount, guests, fields, remove, statisticalFields, swiss, codeSource, changeLeaderType, addGuest, askVehiclePlate,
    aiReviewOffered, aiReviewConsent, setAiReviewConsent, pendingSide,
    readingDocument, setReadingDocument, scanMessage, documentsRead, review, proceedWithReading, readDocument, enterDetailsManually, returnToCamera,
    activeRulesVersion, rulesAccepted, setAcceptedRulesVersion, privacyRead, setPrivacyRead, submitError, submitCheckIn, consentsGiven,
  } = useGuestCheckInFlow({ token, embedded, onCompleted, t });

  const switcher = !embedded && (
    <GuestLanguageBar
      locale={locale}
      chooseLanguage={chooseLanguage}
      context={context}
      languageNotSaved={languageNotSaved}
      languageNotLoaded={languageNotLoaded}
    />
  );

  if (isLoading) {
    return (
      <GuestPageFrame embedded={embedded} switcher={switcher}>
        <CheckInWaitOverlay message={t('checkin.loading')} />
      </GuestPageFrame>
    );
  }

  if (invalidLink || !context) {
    return (
      <GuestPageFrame embedded={embedded} switcher={switcher} testId={invalidLink ? 'checkin-invalid-link' : 'checkin-load-problem'}>
        {isFetching && <CheckInWaitOverlay message={t('checkin.loading')} />}
        <CheckInUnavailable invalidLink={invalidLink} isFetching={isFetching} refetch={refetch} />
      </GuestPageFrame>
    );
  }

  if (searchParams.get('invoice') === '1') {
    return <GuestPageFrame embedded={embedded} switcher={switcher}><GuestInvoiceForm token={token} context={context} /></GuestPageFrame>;
  }

  if (completed) {
    return (
      <GuestPageFrame embedded={embedded} switcher={frame ? null : switcher} testId="checkin-success">
        <CheckInReceipt accessCode={completedAccessCode} submitted={submitted} receiptHeading={receiptHeading} context={context} next={next} taxView={taxView} taxRead={taxRead} token={token} frame={frame} />
      </GuestPageFrame>
    );
  }

  const declaredGuests = context.declaredGuests ?? 1;
  const documentLevels = documentLevelsOf(guests ?? [], swiss);
  const leaders = fields
    .map((field, index) => ({ field, index, level: documentLevels[index] ?? null }))
    .filter((entry): entry is typeof entry & { level: DocumentLevel } => entry.level !== null);
  const swissDocuments = asksSwissDocument(swiss);

  const redoDoneHref = next?.href ?? frame?.backHref;
  const body = (
    <>
      {context.identityRequested && !identity.concluded && (
        <Alert variant="info" className="mb-4" title={t('checkin.identityRequested.title')} data-testid="guest-identity-requested">
          {t('checkin.identityRequested.text')}
        </Alert>
      )}
      {context.documentCorrectionNeeded && (
        <Alert variant="warning" className="mb-4" title={t('checkin.guestActions.documentTitle')} data-testid="guest-document-correction">
          {t('checkin.guestActions.documentText')}
        </Alert>
      )}
      {identity.progress?.biometricOffered && !identity.progress.operatorRequested &&
        ['consent', 'document', 'selfie', 'presence', 'retry'].includes(identity.progress.stage) && current !== STEP_IDENTITY && (
          <Alert variant="info" className="mb-4" title={t('checkin.guestActions.identityTitle')} data-testid="guest-identity-reminder">
            {t('checkin.guestActions.identityText')}
          </Alert>
        )}
      <CardHeader className="gap-1 space-y-0 p-0 pb-4">
        <CardDescription>{t('checkin.stepOf', { step: stepIndex + 1, total: totalSteps })}</CardDescription>
        <h2 ref={stepHeading} tabIndex={-1} className="scroll-mt-4 text-2xl font-semibold tracking-tight">{t(current === STEP_SCAN && showDetails ? 'checkin.reviewGuestData' : STEP_LABEL[current])}</h2>
        {current !== STEP_SCAN && stepIndex + 1 < totalSteps && (
          <CardDescription className="@2xl:hidden">{t('checkin.reopen.nextStep', { name: t(STEP_LABEL[steps[stepIndex + 1]]) })}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="min-w-0 p-0">
        <FormProvider {...form}>
          <form ref={formElement} onSubmit={onSubmit} autoComplete="off" className="space-y-4 [&_select]:min-h-11 [&_select]:text-base [&_input:not([type=checkbox]):not([type=radio]):not([type=hidden])]:min-h-11" data-testid="guest-data-form">
            {!(current === STEP_SCAN && showDetails) && (
              <p key={focusRequest} role="status" className="sr-only" data-testid="checkin-announcement">
                {focusRequest > 0 && problemCount > 0 ? t('checkin.errors.summary', { count: problemCount }) : null}
              </p>
            )}
            {current === STEP_SCAN && !showDetails && (
              <DocumentReadStep
                keepsPhotoForIdentity={context.identityVerification?.biometricOffered === true}
                notArchived={context.documentNotArchived === true || swissDocuments}
                reading={readingDocument}
                message={scanMessage}
                readCount={documentsRead}
                review={null}
                onConfirm={() => undefined}
                onReject={enterDetailsManually}
                onPhoto={(file, _fingerprint, canTryBack, captureSide) => readDocument(file, canTryBack, captureSide)}
                pendingSide={pendingSide}
                aiReview={aiReviewOffered ? { consent: aiReviewConsent, onConsentChange: setAiReviewConsent } : undefined}
                onManual={enterDetailsManually}
                onContinue={enterDetailsManually}
              />
            )}
            {current === STEP_SCAN && showDetails && (
              <div className="space-y-5 [&_fieldset]:min-w-0 [&_input]:scroll-mt-6 [&_[aria-invalid=true]]:border-destructive [&_input:read-only]:bg-muted/50">
                {problemCount > 0 && (
                  <div className="rounded-xl border border-destructive/40 p-3">
                    <p role="status" className="text-sm font-medium" data-testid="checkin-announcement">{t('checkin.errors.summary', { count: problemCount })}</p>
                    <Button type="button" variant="link" className="h-auto min-h-11 whitespace-normal px-0 text-start"
                      onClick={() => formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()}>
                      {t('checkin.goToField')}
                    </Button>
                  </div>
                )}
                {scanMessage && <p role="status" data-testid="checkin-document-message" className="rounded-xl bg-muted/60 p-3 text-sm">{scanMessage}</p>}
                {review && (
                  <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2" data-testid="checkin-inline-name-review">
                    <p className="sm:col-span-2">{t('checkin.scanConfirm', {
                      read: [review.result.guest?.firstName, review.result.guest?.lastName].join(' '),
                      name: [context.guests?.[review.result.guestPosition!]?.firstName, context.guests?.[review.result.guestPosition!]?.lastName].join(' '),
                    })}</p>
                    <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={async () => {
                      setReadingDocument(true);
                      try { await proceedWithReading(review.result); }
                      finally { setReadingDocument(false); }
                    }} disabled={readingDocument}>{t('checkin.scanConfirmButton')}</Button>
                    <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal py-2"
                      onClick={enterDetailsManually} disabled={readingDocument} data-testid="checkin-scan-reject">
                      {t('checkin.scanRejectButton')}
                    </Button>
                  </div>
                )}
                <CheckInGuestsStep
                  resumed={resumed}
                  step={step}
                  fields={fields}
                  declaredGuests={declaredGuests}
                  context={context}
                  codeSource={codeSource}
                  statisticalFields={statisticalFields}
                  swiss={swiss}
                  changeLeaderType={changeLeaderType}
                  remove={remove}
                  addGuest={addGuest}
                  askVehiclePlate={askVehiclePlate}
              />
                <p className="text-sm text-muted-foreground">
                  {swissDocuments ? t('checkin.swiss.documentIntro') : t('checkin.documentIntro')}
                </p>
                {leaders.map(({ field, index, level }) => (
                  <StayGuestDocumentFields key={field.id} index={index} source={codeSource} level={level} />
                ))}
                <Button type="button" variant="ghost" className="h-auto min-h-11 w-full whitespace-normal sm:w-auto"
                  disabled={readingDocument} onClick={() => returnToCamera()}>
                  <ScanLine aria-hidden="true" />{t('checkin.scanTakeAnother')}
                </Button>
              </div>
            )}
            {current === STEP_TAX && (
              <TouristTaxStep
                token={token}
                view={taxView}
                refetch={taxRead.refetch}
                fetching={taxRead.isFetching}
                onPayingChange={setTaxPaying}
                onCannotPayChange={setTaxCannotPay}
              />
            )}
            {/* Only a check-in that opens on the identity reopens there on the phone: elsewhere the phone starts from the first step and the data typed here stay here. */}
            {current === STEP_IDENTITY && <IdentityStep identity={identity} token={token} reuseScannedDocument offerPhone={identityFirst} />}
            {current === STEP_CONSENTS && (
              <CheckInConsentsStep
                context={context}
                activeRulesVersion={activeRulesVersion}
                rulesAccepted={rulesAccepted}
                setAcceptedRulesVersion={setAcceptedRulesVersion}
                privacyRead={privacyRead}
                setPrivacyRead={setPrivacyRead}
              />
            )}
            {submitError && (
              <p role="alert" className="text-sm text-destructive" data-testid="checkin-submit-error">
                {submitError}
              </p>
            )}
            {identityRedo && identity.concluded && redoDoneHref && (
              <div className="flex justify-end border-t pt-4">
                <Button asChild className="h-auto min-h-11 whitespace-normal py-2">
                  <Link to={redoDoneHref} data-testid="checkin-identity-redo-done">{next?.label ?? t('checkin.redesign.back')}</Link>
                </Button>
              </div>
            )}
            {!identityRedo && (current !== STEP_SCAN || showDetails) && (
              <CheckInStepActions
                steps={steps}
                stepIndex={stepIndex}
                current={current}
                identity={identity}
                taxPaying={taxPaying}
                taxBlocksNext={taxBlocksNext}
                goToStep={goToStep}
                goNext={goNext}
                submitCheckIn={submitCheckIn}
                consentsGiven={consentsGiven}
                detailsPending={current === STEP_SCAN && (review !== null || readingDocument)}
              />
            )}
            {current === STEP_CONSENTS && !consentsGiven && (
              <p id="checkin-submit-hint" className="text-right text-xs text-foreground/70" data-testid="checkin-submit-hint">
                {t('checkin.submitHint')}
              </p>
            )}
          </form>
        </FormProvider>
      </CardContent>
    </>
  );

  if (frame) {
    return (
      <GuestPageFrame embedded switcher={null} testId="checkin-page">
        {readingDocument && <CheckInWaitOverlay message={t('checkin.identity.document.sending')} />}
        {submitCheckIn.isPending && !submitCheckIn.isPaused && <CheckInWaitOverlay message={t('checkin.saving')} />}
        <CheckInRedesignFrame frame={frame} propertyName={context.propertyName} steps={steps} current={current} stepIndex={stepIndex}>
          {body}
        </CheckInRedesignFrame>
      </GuestPageFrame>
    );
  }

  return (
    <GuestPageFrame embedded={embedded} switcher={switcher} testId="checkin-page">
      {readingDocument && <CheckInWaitOverlay message={t('checkin.identity.document.sending')} />}
      {submitCheckIn.isPending && !submitCheckIn.isPaused && <CheckInWaitOverlay message={t('checkin.saving')} />}
      <Card className="@container mx-auto w-full max-w-4xl wrap-anywhere rounded-[20px]">
        <header className="space-y-3 rounded-t-[20px] border-b bg-muted/30 px-4 py-4 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h1 className="text-xl font-bold">{t('checkin.guestCheckIn')}</h1>
            <p className="min-w-0 break-words text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{context.propertyName}</span>
              {context.checkInDate && context.checkOutDate && (
                <span className="block @xl:inline @xl:ms-3">{formatDate(context.checkInDate)} – {formatDate(context.checkOutDate)}</span>
              )}
            </p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar"
            aria-label={t('checkin.guestCheckIn')} aria-valuemin={0} aria-valuemax={totalSteps} aria-valuenow={stepIndex + 1}
            aria-valuetext={t('checkin.stepOf', { step: stepIndex + 1, total: totalSteps })}
            data-testid="checkin-progress">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(stepIndex + 1) * 100 / totalSteps}%` }} />
          </div>
          <ol className="hidden gap-4 @2xl:flex" aria-label={t('checkin.guestCheckIn')}>
            {steps.map((id, i) => <li key={id} aria-current={id === current ? 'step' : undefined}
              className="min-w-0 flex-1 text-sm text-muted-foreground aria-[current=step]:font-semibold aria-[current=step]:text-foreground">
              {i + 1}. {t(STEP_LABEL[id])}
            </li>)}
          </ol>
        </header>
        <div className="min-w-0 px-4 py-5 sm:px-7 sm:py-6">
          {body}
        </div>
      </Card>
    </GuestPageFrame>
  );
}
