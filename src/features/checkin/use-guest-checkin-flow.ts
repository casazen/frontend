import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { publicCheckinApi } from '@/api/checkin.api';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { getDocumentTypeLabel } from '@/lib/i18n-labels';
import { prepareDocumentPhoto } from '@/lib/image-capture';
import { getServerFieldErrorsByPath } from '@/lib/server-validation-errors';
import { useCheckInContext, useGuestTouristTax, useSetCheckInLanguage, useSubmitGuestCheckIn } from '@/queries/use-checkin';
import type { AlloggiatiCodeList, CheckInDocumentReadResult, StayGuestType } from '@/types/public-checkin.types';
import { isListAvailable, type CodeTableSource } from './components/code-table';
import { countFieldErrors, documentPaths, emptyForm, firstStepWithProblems, personalPaths, toFormPath, type FormPath } from './lib/checkin-form-paths';
import { STEP_CONSENTS, STEP_DOCUMENT, STEP_GUESTS, STEP_IDENTITY, STEP_SCAN, STEP_TAX, stepAfterGone, stepsOf } from './lib/checkin-steps';
import { IDENTITY_STEP_PARAM } from './lib/door-model';
import { mergeDocumentReadings } from './lib/document-prefill';
import { documentReadProblemMessage, guestProblemMessage, translateGuestServerCode } from './lib/guest-errors';
import { offeredGuestLocales, resolveGuestLocale, useGuestPageLocale, type GuestLocale } from './lib/guest-locale';
import { blocksNextStep, guestTaxAvailability, withoutPaymentReturn } from './lib/tourist-tax-model';
import {
  createPublicCheckInFormSchema,
  documentLevelsOf,
  followerTypeOf,
  initialStayGuests,
  officialListIssues,
  requiredStatisticalFields,
  stayGuestDefaults,
  swissRulesOf,
  toPublicCheckInSubmitRequest,
  type PublicCheckInFormValues,
  type StayGuestFormValues,
} from './schemas/checkin.schema';
import { useIdentityVerification } from './use-identity-verification';

const COMPLETE_STATUSES = new Set(['Completo', 'AlloggiatiInviato']);
const REDO_STEPS: readonly number[] = [STEP_IDENTITY];

const captureGuidance: Readonly<Record<string, string>> = {
  document_not_found: 'checkin.identity.guidance.document_not_found',
  document_edges_not_visible: 'checkin.identity.guidance.document_edges_not_visible',
};

function scanReasonKey(reason?: string | null): string {
  if (reason && Object.hasOwn(captureGuidance, reason)) return captureGuidance[reason];
  if (reason === 'not_document') return 'checkin.scanNotDocument';
  return reason === 'unavailable' || reason === 'budget' ? 'checkin.scanUnavailable' : 'checkin.scanUnread';
}

/**
 * The state of the guest check-in (the link, the steps, the form, the reading of the document, the tourist tax, the identity check, the consents and the send), moved out of the page as it was: the same hooks in the
 * same order. The translation function is the one of the page, so that no hook is added.
 */
export function useGuestCheckInFlow({ token, embedded, onCompleted, t }: { token: string; embedded: boolean; onCompleted?: () => void; t: TFunction }) {
  const { data: context, isLoading, isFetching, error: contextError, refetch } = useCheckInContext(token);
  const submitCheckIn = useSubmitGuestCheckIn(token);
  const saveLanguage = useSetCheckInLanguage(token);
  // The identity check (CHK-11): its state lives here, so that going back and forth between the steps keeps where the guest is in it.
  const identity = useIdentityVerification(token, context?.identityVerification);
  const [searchParams, setSearchParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const taxOffered = isFeatureEnabled(flags, 'touristTaxOnlinePayment');
  const aiReviewOffered = context?.aiDocumentReviewAvailable === true && isFeatureEnabled(flags, 'checkInAiDocumentReview');
  const [aiReviewConsent, setAiReviewConsent] = useState(false);
  const taxRead = useGuestTouristTax(token, taxOffered && Boolean(context));
  const taxAvailability = guestTaxAvailability({
    enabled: taxOffered,
    isPending: taxRead.isPending,
    isError: taxRead.isError,
    error: taxRead.error,
    hasData: taxRead.data !== undefined,
  });
  const taxView = taxAvailability === 'ready' ? (taxRead.data ?? null) : null;
  // The door and a new photo asked after a completed check-in open on the identity: the data of the guests are already on file.
  const identityFirst = searchParams.get('step') === IDENTITY_STEP_PARAM || context?.identityRequested === true;
  const finishWithIdentity = identity.progress?.selfHosted === true && !identityFirst;
  // A new photo asked after a completed check-in is the identity alone: the data, the consents and the tax are on file and nothing is sent again.
  const identityRedo = context?.identityRequested === true && identity.progress !== null;
  const steps = identityRedo ? REDO_STEPS : stepsOf(identity.progress !== null, taxAvailability === 'ready' || taxAvailability === 'failed', finishWithIdentity);
  const [resumed] = useState(() => searchParams.get('resume') === 'guests');
  const [showDetails, setShowDetails] = useState(resumed);
  const [step, setStep] = useState<number | null>(null);
  const doorIdentity = identityFirst && steps.includes(STEP_IDENTITY);
  const startStep = doorIdentity ? STEP_IDENTITY : STEP_SCAN;
  const wantedStep = step ?? startStep;
  const current = steps.includes(wantedStep) ? wantedStep : stepAfterGone(wantedStep, steps);
  const [taxCannotPay, setTaxCannotPay] = useState(false);
  const taxBlocksNext = (finishWithIdentity && current === STEP_CONSENTS && taxAvailability === 'loading')
    || (current === STEP_TAX && taxView !== null && blocksNextStep(taxView) && !taxCannotPay);
  const [taxPaying, setTaxPaying] = useState(false);
  const stepIndex = steps.indexOf(current);
  const totalSteps = steps.length;
  const [submitted, setSubmitted] = useState(false);
  const [completedAccessCode, setCompletedAccessCode] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [languageNotSaved, setLanguageNotSaved] = useState(false);
  const [languageNotLoaded, setLanguageNotLoaded] = useState(false);
  const [chosenLocale, setChosenLocale] = useState<GuestLocale | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const [readingDocument, setReadingDocument] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [documentsRead, setDocumentsRead] = useState(0);
  const [sidesRead, setSidesRead] = useState<{ guest: number; sides: string[] } | null>(null);
  const [checkingBackForName, setCheckingBackForName] = useState(false);
  const firstSide = useRef<CheckInDocumentReadResult | null>(null);
  const [review, setReview] = useState<{ result: CheckInDocumentReadResult } | null>(null);
  const [privacyRead, setPrivacyRead] = useState(false);
  const [acceptedRulesVersion, setAcceptedRulesVersion] = useState<string | undefined>();
  const activeRulesVersion = context?.houseRulesVersion ?? undefined;
  const rulesAccepted = !activeRulesVersion || activeRulesVersion === acceptedRulesVersion;
  const consentsGiven = privacyRead && rulesAccepted;
  const formElement = useRef<HTMLFormElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    stepHeading.current?.focus();
  }, [current]);

  function goToStep(nextStep: number) {
    focusHeading.current = true;
    setStep(nextStep);
    if (current === STEP_SCAN || nextStep === STEP_SCAN) {
      const next = new URLSearchParams(searchParams);
      if (nextStep === STEP_SCAN && !showDetails) next.delete('resume');
      else next.set('resume', 'guests');
      next.delete('step');
      setSearchParams(next, { replace: true });
    }
  }

  const pendingSide: 'front' | 'back' | null = checkingBackForName ? 'back' : !sidesRead
    ? null
    : sidesRead.sides.includes('front') && !sidesRead.sides.includes('back')
      ? 'back'
      : sidesRead.sides.includes('back') && !sidesRead.sides.includes('front')
        ? 'front'
        : null;

  const moveFromScan = (keepReview = false) => {
    firstSide.current = null;
    setCheckingBackForName(false);
    setSidesRead(null);
    if (!keepReview) setReview(null);
    setShowDetails(true);
    const resume = new URLSearchParams(searchParams);
    resume.set('resume', 'guests');
    setSearchParams(resume, { replace: true });
  };

  const enterDetailsManually = () => {
    moveFromScan();
  };

  const returnToCamera = () => {
    setReview(null);
    setDocumentsRead(0);
    setScanMessage(null);
    setShowDetails(false);
    const next = new URLSearchParams(searchParams);
    next.delete('resume');
    setSearchParams(next, { replace: true });
  };

  const portalLanguage = embedded ? offeredGuestLocales(context?.supportedLanguages).find((language) => language === searchParams.get('lang')) : undefined;
  const locale = chosenLocale ?? portalLanguage ?? resolveGuestLocale(context?.language);
  const keepLocale = useCallback((stayedIn: GuestLocale) => {
    setChosenLocale(stayedIn);
    setLanguageNotLoaded(true);
  }, []);
  useGuestPageLocale(locale, keepLocale);
  const status = getHttpStatus(contextError);
  const invalidLink = !token || status === 404 || status === 410 || context?.status === 'Scaduto';
  const completed = submitted || context?.completed || (context && COMPLETE_STATUSES.has(context.status));
  const sessionOpen = context && !invalidLink && !completed;
  const receiptHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (completed) receiptHeading.current?.focus();
  }, [completed]);

  const statisticalFields = useMemo(() => requiredStatisticalFields(context?.requiredGuestFields), [context?.requiredGuestFields]);
  const swiss = useMemo(() => swissRulesOf(context?.requiredGuestFields, context?.checkInDate), [context?.requiredGuestFields, context?.checkInDate]);
  const askVehiclePlate = context?.askVehiclePlate === true;
  const schema = useMemo(() => createPublicCheckInFormSchema(statisticalFields, swiss), [statisticalFields, swiss]);

  const form = useForm<PublicCheckInFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: emptyForm(),
  });
  const { control, handleSubmit, setValue, setError, getValues, trigger, reset } = form;
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'guests' });

  // The form starts from what the server has on file (the guests and how many are declared) and is set again only when that changes: a
  // new `context` object with the same data (a refetch, another field of the context) must never wipe what the guest has typed. The invoice
  // step starts with the guest's «yes» when the booking has it (the flags of the context, never the data), and is not part of that key: the
  // flags do not change while the guest fills in the form.
  const startedFrom = useRef<string | null>(null);
  useEffect(() => {
    if (!context || context.completed) return;
    const onFile = JSON.stringify([context.guests ?? null, context.declaredGuests ?? null]);
    if (startedFrom.current === onFile) return;
    startedFrom.current = onFile;
    const initial = initialStayGuests(context.guests, context.declaredGuests);
    const savedType = context.guests?.[0]?.type;
    const group = swiss.asked.size === 0 && initial.length > 1 && savedType !== 'HeadOfFamily';
    if (group) {
      initial[0].type = 'HeadOfGroup';
      initial.slice(1).forEach(guest => { guest.type = 'GroupMember'; });
    }
    reset({
      guests: initial,
      marketingConsentEmail: false,
      marketingConsentWhatsApp: false,
      marketingEmail: '',
      marketingObjection: false,
      softOptInEmail: '',
    });
  }, [context, reset, swiss]);

  useEffect(() => {
    if (focusRequest === 0) return;
    formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [focusRequest]);

  // A payment method that redirects sends the guest back to this page with the secret of the intent in the address (E25/F01/US02/T01): the address is replaced by the one without
  // it, so the secret stays neither in the address bar nor in the history. What the payment did is read from the server, never from these words.
  useEffect(() => {
    const cleaned = withoutPaymentReturn(searchParams);
    if (cleaned) setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams]);

  const codeSource = useMemo<CodeTableSource>(
    () => ({
      scope: `checkin-${token}`,
      availableTables: context?.availableCodeTables ?? [],
      search: (list, query) => publicCheckinApi.searchCodes(token, list, query),
    }),
    [context?.availableCodeTables, token],
  );

  const guests = useWatch({ control, name: 'guests' });

  const chooseLanguage = (next: GuestLocale) => {
    setChosenLocale(next);
    setLanguageNotSaved(false);
    setLanguageNotLoaded(false);
    if (sessionOpen) saveLanguage.mutate(next, { onError: () => setLanguageNotSaved(true) });
  };

  const changeLeaderType = (type: StayGuestType) => {
    const [head, ...companions] = getValues('guests');
    replace([{ ...head, type }, ...companions.map(guest => ({ ...guest, type: followerTypeOf(type) }))]);
  };

  const addGuest = () => append(stayGuestDefaults(followerTypeOf(getValues('guests.0.type'))));

  const stepPaths = (currentStep: number): FormPath[] => {
    const current = getValues('guests');
    if (currentStep === STEP_SCAN) return [
      ...personalPaths(current, statisticalFields),
      ...documentPaths(documentLevelsOf(current, swiss)),
      ...(askVehiclePlate ? (['vehiclePlate'] as const) : []),
    ];
    if (currentStep === STEP_CONSENTS) return ['marketingConsentEmail', 'marketingConsentWhatsApp', 'marketingEmail', 'marketingObjection', 'softOptInEmail'];
    return [];
  };

  const reportProblems = () => setFocusRequest((n) => n + 1);

  // With `onTouched` a message set by the step check would stay until the field loses focus: the mousedown on «Continua» then removes it, the button moves up
  // and the click lands outside it. Touching the invalid fields makes a correction clear its message while the guest types.
  const touchInvalidFields = (paths: readonly FormPath[]) => {
    for (const path of paths) {
      if (form.getFieldState(path).invalid) setValue(path, getValues(path), { shouldTouch: true });
    }
  };
  const problemCount = countFieldErrors(form.formState.errors);

  const validateDetails = async () => {
    const valid = await trigger(stepPaths(STEP_SCAN));
    const entries = getValues('guests');
    const extra = officialListIssues(entries, context?.availableCodeTables ?? []);
    extra.forEach(issue => setError(`guests.${issue.index}.${issue.field}`, { type: 'official', message: issue.message }));
    return valid && extra.length === 0 && entries.length === (context?.declaredGuests ?? 1);
  };

  const goNext = async () => {
    if (current === STEP_IDENTITY && !identity.concluded) return;
    if (current === STEP_CONSENTS && !consentsGiven) return;
    if (taxBlocksNext || taxPaying) return;
    const valid = current === STEP_SCAN ? await validateDetails() : await trigger(stepPaths(current));
    if (valid) {
      goToStep(steps[Math.min(totalSteps - 1, stepIndex + 1)]);
      return;
    }
    touchInvalidFields(stepPaths(current));
    reportProblems();
  };

  const bindOfficial = async (
    index: number,
    list: AlloggiatiCodeList,
    query: string | null | undefined,
    nameField: 'documentTypeLabel' | 'birthComuneName' | 'birthCountryName' | 'citizenshipName' | 'documentIssuePlaceName' | 'residenceComuneName' | 'residenceCountryName',
    codeField: 'documentTypeCode' | 'birthComuneCode' | 'birthCountryCode' | 'citizenshipCode' | 'documentIssuePlaceCode' | 'residenceComuneCode' | 'residenceCountryCode',
    province?: string | null,
  ) => {
    if (query) setValue(`guests.${index}.${codeField}`, '', { shouldDirty: true });
    if (!query || !isListAvailable(codeSource, list)) return;
    const entries = await codeSource.search(list, query).catch(() => []);
    const norm = (value: string) => value.trim().toLocaleLowerCase('it');
    const matches = entries.filter((entry) =>
      (!province || norm(entry.province ?? '') === norm(province)) &&
      [entry.code, entry.description, entry.citizenshipLabel].some((value) => value && norm(value) === norm(query)));
    if (matches.length !== 1) return;
    const [hit] = matches;
    setValue(`guests.${index}.${nameField}`, hit.description, { shouldDirty: true });
    setValue(`guests.${index}.${codeField}`, hit.code, { shouldDirty: true });
    if (nameField === 'documentTypeLabel') setValue(`guests.${index}.documentType`, '', { shouldDirty: true });
    if (hit.province && nameField === 'residenceComuneName') setValue(`guests.${index}.residenceProvince`, hit.province, { shouldDirty: true });
    if (hit.province && nameField === 'birthComuneName') setValue(`guests.${index}.birthProvince`, hit.province, { shouldDirty: true });
  };

  const applyDocument = async (result: CheckInDocumentReadResult) => {
    const index = result.guestPosition;
    const guest = result.guest;
    if (!guest || index == null || !getValues('guests')[index]) {
      setScanMessage(t('checkin.scanMismatch'));
      return;
    }
    const booked = context?.guests?.[index];
    if (!booked) return;
    const write = (field: keyof StayGuestFormValues, value: string | null | undefined) => {
      if (value) setValue(`guests.${index}.${field}`, value, { shouldDirty: true });
    };
    write('firstName', booked.firstName);
    write('lastName', booked.lastName);
    if (guest.gender === 'Male' || guest.gender === 'Female') write('gender', guest.gender);
    write('dateOfBirth', guest.dateOfBirth);
    if (guest.bornInItaly === true) {
      setValue(`guests.${index}.bornInItaly`, 'yes', { shouldDirty: true });
      write('birthComuneName', guest.birthPlace);
      write('birthProvince', guest.birthProvince);
    } else if (guest.bornInItaly === false) {
      setValue(`guests.${index}.bornInItaly`, 'no', { shouldDirty: true });
      write('birthCountryName', guest.birthPlace);
    }
    write('citizenshipName', guest.citizenship);
    write('residenceStreet', guest.residenceStreet);
    write('residencePostalCode', guest.residencePostalCode);
    write('residenceCityName', guest.residenceCityName);
    write('residenceCountryName', guest.residenceCountryName);
    if (guest.residenceInItaly != null) {
      write('residenceInItaly', guest.residenceInItaly ? 'yes' : 'no');
      if (guest.residenceInItaly) {
        write('residenceComuneName', guest.residenceCityName);
        write('residenceProvince', guest.residenceProvince);
      }
    }
    let officialKind: string | undefined;
    if (guest.documentKind === 'Passport' || guest.documentKind === 'IdentityCard' || guest.documentKind === 'DriversLicense') {
      if (isListAvailable(codeSource, 'documenti')) {
        officialKind = { Passport: 'PASOR', IdentityCard: 'IDENT', DriversLicense: 'PATEN' }[guest.documentKind];
        write('documentType', guest.documentKind);
        write('documentTypeLabel', getDocumentTypeLabel(guest.documentKind, t));
      } else {
        write('documentType', guest.documentKind);
      }
    }
    write('documentNumber', guest.documentNumber);
    write('documentIssuedOn', guest.documentIssuedOn);
    write('documentExpiresOn', guest.documentExpiresOn);
    write('documentIssuePlaceName', guest.issuePlace);
    await Promise.all([
      bindOfficial(index, 'documenti', officialKind, 'documentTypeLabel', 'documentTypeCode'),
      guest.bornInItaly === true && bindOfficial(index, 'comuni', guest.birthPlace, 'birthComuneName', 'birthComuneCode', guest.birthProvince),
      guest.residenceInItaly === true && bindOfficial(index, 'comuni', guest.residenceCityName, 'residenceComuneName', 'residenceComuneCode', guest.residenceProvince),
      bindOfficial(index, 'stati', guest.residenceCountryName, 'residenceCountryName', 'residenceCountryCode'),
      guest.bornInItaly === false && bindOfficial(index, 'stati', guest.birthPlace, 'birthCountryName', 'birthCountryCode'),
      bindOfficial(index, 'stati', guest.citizenship, 'citizenshipName', 'citizenshipCode'),
      bindOfficial(index, 'luoghi', guest.issuePlace, 'documentIssuePlaceName', 'documentIssuePlaceCode'),
    ]);
    setDocumentsRead((count) => count + 1);
    if (result.side) {
      const side = result.side;
      setSidesRead((previous) => ({ guest: index, sides: [...new Set([...(previous?.guest === index ? previous.sides : []), side])] }));
    }
    setScanMessage(t('checkin.scanReadOk', { name: [booked.firstName, booked.lastName].join(' ') }));
  };

  const proceedWithReading = async (result: CheckInDocumentReadResult) => {
    await applyDocument(result);
    moveFromScan();
    if (await validateDetails()) return;
    touchInvalidFields(stepPaths(STEP_SCAN));
    reportProblems();
  };

  // Resolves `true` when the photo was read and taken into the step; `false` when it was refused, so the camera waits for a new shot instead of reading the same card again.
  const readDocument = async (file: File, canTryBack: boolean, captureSide: 'front' | 'back' | 'single'): Promise<boolean> => {
    setReadingDocument(true);
    setScanMessage(null);
    setReview(null);
    try {
      const prepared = await prepareDocumentPhoto(file, { withSelfie: true });
      if (!prepared.ok) {
        setScanMessage(t(`checkin.identity.problem.${prepared.problem}`));
        return false;
      }
      const photo = prepared.blob === file ? file : new File([prepared.blob], 'document.jpg', { type: prepared.blob.type });
      const result = await publicCheckinApi.readDocument(token, photo, {
        aiReviewConsent: aiReviewOffered && aiReviewConsent,
        ...(context?.identityVerification?.biometricOffered ? { captureSide } : {}),
      });
      if (result.documentSaved === false) {
        setScanMessage(t('checkin.scanSaveFailed'));
        return false;
      }
      if (!result.read || result.guestPosition == null || !getValues('guests')[result.guestPosition] || !context?.guests?.[result.guestPosition]) {
        if (canTryBack && result.reason === 'guest_mismatch') {
          setCheckingBackForName(true);
          return true;
        }
        const key = result.reason === 'guest_mismatch' ? 'checkin.scanNameMismatch' : result.read ? 'checkin.scanMismatch' : scanReasonKey(result.reason);
        setScanMessage(t(key));
        if (result.reason === 'guest_mismatch') {
          enterDetailsManually();
          return true;
        }
        return false;
      }
      if (checkingBackForName && result.side !== 'back') {
        setScanMessage(t('checkin.scanNeedSide.back'));
        return false;
      }
      const index = result.guestPosition;
      let reading = result;
      if (result.side === 'front' || result.side === 'back') {
        const held = firstSide.current;
        if (held && (held.guestPosition !== index || held.side === result.side)) {
          setScanMessage(t(held.guestPosition !== index ? 'checkin.scanMismatch' : `checkin.scanNeedSide.${held.side === 'front' ? 'back' : 'front'}`));
          return false;
        }
        if (!held && !checkingBackForName) {
          firstSide.current = result;
          setSidesRead({ guest: index, sides: [result.side] });
          return true;
        }
        if (held) reading = result.side === 'back' ? mergeDocumentReadings(held, result) : mergeDocumentReadings(result, held);
      } else if (firstSide.current) {
        setScanMessage(t('checkin.scanMismatch'));
        return false;
      }
      if (reading.confirmGuest) {
        setReview({ result: reading });
        moveFromScan(true);
      } else {
        await proceedWithReading(reading);
      }
      if (reading.aiFilled?.length) setScanMessage(t('checkin.aiReviewFilled'));
      return true;
    } catch (error) {
      setScanMessage(documentReadProblemMessage(error, t));
      return false;
    } finally {
      setReadingDocument(false);
    }
  };

  const submitInFlight = useRef(false);
  const onSubmit = handleSubmit(
    // eslint-disable-next-line react-hooks/refs -- handleSubmit only wraps the callback: react-hook-form runs it on submit, never during render
    async (values) => {
      if (submitInFlight.current || current !== steps[steps.length - 1] || !privacyRead || !rulesAccepted || (identity.progress && !identity.concluded)) return;
      submitInFlight.current = true;
      setSubmitError(null);
      try {
        const result = await submitCheckIn.mutateAsync({ ...toPublicCheckInSubmitRequest(values, { statisticalFields, swiss }), privacyNoticeAcknowledged: privacyRead, houseRulesVersion: acceptedRulesVersion });
        setCompletedAccessCode(result.accessCode ?? null);
        submitCheckIn.reset();
        setSubmitted(true);
        onCompleted?.();
      } catch (error) {
        if (getHttpStatus(error) === 409) {
          const latest = await refetch();
          if (latest.data?.completed || (latest.data && COMPLETE_STATUSES.has(latest.data.status))) {
            onCompleted?.();
            return;
          }
          setSubmitError(guestProblemMessage(error, t));
          return;
        }

        const current = getValues('guests');
        const serverErrors = getServerFieldErrorsByPath(error, t('checkin.validation.invalidValue'), {
          translateCode: (code) => translateGuestServerCode(code, t),
        });
        const invalid = Object.entries(serverErrors)
          .map(([path, message]) => ({ path: toFormPath(path, current.length), message }))
          .filter((entry): entry is { path: FormPath; message: string } => entry.path !== null);
        invalid.forEach(({ path, message }) => setError(path, { type: 'server', message }));

        const firstInvalidStep = [STEP_SCAN, STEP_CONSENTS].find((candidate) => {
          const paths = stepPaths(candidate);
          return invalid.some(({ path }) => paths.includes(path));
        });
        if (firstInvalidStep) {
          if (firstInvalidStep === STEP_SCAN) setShowDetails(true);
          setStep(firstInvalidStep);
          setSubmitError(t('checkin.fixHighlightedFields'));
          reportProblems();
        } else {
          setSubmitError(guestProblemMessage(error, t));
        }
      } finally {
        submitInFlight.current = false;
      }
    },
    (errors) => {
      const target = firstStepWithProblems(errors, statisticalFields);
      if (target === STEP_GUESTS || target === STEP_DOCUMENT) {
        setShowDetails(true);
        setStep(STEP_SCAN);
      } else if (target !== null && target !== current) setStep(target);
      reportProblems();
    },
  );

  const submittedIdentity = useRef<string | null>(null);
  useEffect(() => {
    if (!finishWithIdentity || current !== STEP_IDENTITY || identity.progress?.stage !== 'done'
      || !sessionOpen || !consentsGiven || !context?.sessionId || submittedIdentity.current === context.sessionId) return;
    submittedIdentity.current = context.sessionId;
    formElement.current?.requestSubmit();
  }, [finishWithIdentity, current, identity.progress?.stage, sessionOpen, consentsGiven, context?.sessionId]);

  return {
    context, isLoading, isFetching, refetch, invalidLink, completed, identityFirst, identityRedo, submitted, completedAccessCode, receiptHeading, searchParams,
    locale, chooseLanguage, languageNotSaved, languageNotLoaded,
    steps, current, stepIndex, totalSteps, stepHeading, goToStep, goNext, resumed, step, showDetails, setShowDetails,
    taxRead, taxView, taxPaying, setTaxPaying, setTaxCannotPay, taxBlocksNext,
    identity,
    form, formElement, onSubmit, focusRequest, problemCount, guests, fields, remove, statisticalFields, swiss, codeSource, changeLeaderType, addGuest, askVehiclePlate,
    aiReviewOffered, aiReviewConsent, setAiReviewConsent, pendingSide,
    readingDocument, setReadingDocument, scanMessage, documentsRead, review, proceedWithReading, readDocument, enterDetailsManually, returnToCamera,
    activeRulesVersion, rulesAccepted, setAcceptedRulesVersion, privacyRead, setPrivacyRead, submitError, submitCheckIn, consentsGiven,
  };
}
