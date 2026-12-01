import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormProvider, useFieldArray, useForm, useWatch, type FieldErrors, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { prepareDocumentPhoto } from '@/lib/image-capture';
import { formatDate } from '@/lib/utils';
import { useCheckInContext, useGuestTouristTax, useSetCheckInLanguage, useSubmitGuestCheckIn } from '@/queries/use-checkin';
import { publicCheckinApi } from '@/api/checkin.api';
import {
  MAX_STAY_GUESTS,
  createPublicCheckInFormSchema,
  followerTypeOf,
  guestFormPathOf,
  initialStayGuests,
  officialListIssues,
  requiredStatisticalFields,
  requiresDocument,
  stayGuestDefaults,
  toPublicCheckInSubmitRequest,
  type PublicCheckInFormValues,
  type StatisticalGuestField,
  type StayGuestFormValues,
} from './schemas/checkin.schema';
import { StayGuestDocumentFields, StayGuestPersonalFields } from './components/stay-guest-fields';
import { DocumentReadStep, type DocumentPhotos, type ScannedDocumentType } from './components/document-read-step';
import { GuestPageFrame } from './components/guest-page-frame';
import { GuestInvoiceForm } from './guest-invoice-form';
import { LanguageSwitcher } from './components/language-switcher';
import { isListAvailable, type CodeTableSource } from './components/code-table';
import { IDENTITY_STEP_PARAM } from './lib/door-model';
import { offeredGuestLocales, resolveGuestLocale, useGuestPageLocale, type GuestLocale } from './lib/guest-locale';
import { guestProblemMessage, translateGuestServerCode } from './lib/guest-errors';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { getServerFieldErrorsByPath } from '@/lib/server-validation-errors';
import { CheckCircle2, ChevronLeft, ChevronRight, UserPlus } from 'lucide-react';
import type { AlloggiatiCodeList, CheckInDocumentReadResult, StayGuestType } from '@/types/public-checkin.types';
import { ConsentStep } from './ConsentStep';
import { IdentityStep } from './identity-step';
import { blocksNextStep, guestTaxAvailability, guestTaxOutlook, isShownOnCompletedCheckIn, withoutPaymentReturn } from './lib/tourist-tax-model';
import { TouristTaxStep } from './tourist-tax-step';
import { useIdentityVerification } from './use-identity-verification';

type FormPath = FieldPath<PublicCheckInFormValues>;

const COMPLETE_STATUSES = new Set(['Completo', 'AlloggiatiInviato']);

const STEP_SCAN = 1;
const STEP_CONSENTS = 5;
const STEP_IDENTITY = 6;
const STEP_TAX = 7;

/** Every step in the order the page shows them: the steps that are not in `stepsOf` are skipped, and the step that follows one that went away is found here. */
const STEP_ORDER: readonly number[] = [STEP_SCAN, STEP_IDENTITY, STEP_TAX, STEP_CONSENTS];

/**
 * The steps of the page in order. The identity step is there only while the API offers the identity verification (`identityVerification` in the
 * context), the tax step only while it offers the tourist tax payment (the flag on, the organization offering it, its account ready).
 */
function stepsOf(identity: boolean, tax: boolean): readonly number[] {
  return STEP_ORDER.filter((candidate) => (candidate === STEP_IDENTITY ? identity : candidate === STEP_TAX ? tax : true));
}

/** The step a guest is at when the one they were at went away while the page was open (the verification or the tax payment was switched off): the one that follows it. */
function stepAfterGone(gone: number, steps: readonly number[]): number {
  return STEP_ORDER.slice(STEP_ORDER.indexOf(gone) + 1).find((candidate) => steps.includes(candidate)) ?? STEP_CONSENTS;
}

function scanReasonKey(reason?: string | null): string {
  return reason === 'unavailable' || reason === 'budget' ? 'checkin.scanUnavailable' : 'checkin.scanUnread';
}

/** Fields of each guest checked before leaving the first step (personal data). */
const PERSONAL_FIELDS = [
  'type',
  'firstName',
  'lastName',
  'gender',
  'dateOfBirth',
  'bornInItaly',
  'birthComuneName',
  'birthProvince',
  'birthCountryName',
  'citizenshipName',
  'residenceInItaly',
  'residenceComuneName',
  'residenceProvince',
  'residenceCountryName',
] as const satisfies readonly (keyof StayGuestFormValues)[];

/** Fields of a single guest or head checked before leaving the second step (document). */
const DOCUMENT_FIELDS = [
  'documentType',
  'documentNumber',
  'documentIssuePlaceName',
  'documentIssuedOn',
  'documentExpiresOn',
] as const satisfies readonly (keyof StayGuestFormValues)[];

function personalPaths(guests: readonly StayGuestFormValues[], statistical: readonly StatisticalGuestField[]): FormPath[] {
  return guests.flatMap((_, index) =>
    [...PERSONAL_FIELDS, ...statistical].map((field) => `guests.${index}.${field}` as FormPath),
  );
}

function documentPaths(guests: readonly StayGuestFormValues[]): FormPath[] {
  return guests.flatMap((guest, index) =>
    requiresDocument(guest.type) ? DOCUMENT_FIELDS.map((field) => `guests.${index}.${field}` as FormPath) : [],
  );
}

/** Server error path → the form path that shows it, or null when the form has no such field. */
function toFormPath(path: string, guestCount: number): FormPath | null {
  if (path === 'marketingConsentEmail') return 'marketingConsentEmail';
  if (path === 'marketingConsentWhatsApp') return 'marketingConsentWhatsApp';
  if (path === 'marketingEmail') return 'marketingEmail';
  return guestFormPathOf(path, guestCount);
}

/** How many fields are in error, for the announcement that follows a failed attempt (the form keeps the errors in a tree). */
function countFieldErrors(errors: FieldErrors | undefined): number {
  if (!errors) return 0;
  let count = 0;
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== 'object' || ['ref', 'type', 'types', 'root'].includes(key)) continue;
    const entry = value as { message?: unknown } & FieldErrors;
    if (typeof entry.message === 'string' && entry.message) count += 1;
    count += countFieldErrors(entry);
  }
  return count;
}

/**
 * The first step of the page that holds a field the form found invalid when the guest sent it, or `null` when none of the fields of the steps is (the invoice step counts). The guest who
 * came in at the identity step (through the door of the property) may never have typed the data of the first ones: the send takes them there instead of leaving them at a button that
 * seems to do nothing.
 */
function firstStepWithProblems(errors: FieldErrors<PublicCheckInFormValues>, statistical: readonly StatisticalGuestField[]): number | null {
  const guestErrors: unknown = errors.guests;
  const entries = Array.isArray(guestErrors) ? (guestErrors as Array<Record<string, unknown> | undefined>) : [];
  const fieldsInError = new Set(entries.flatMap((entry) => (entry ? Object.keys(entry) : [])));
  return [...PERSONAL_FIELDS, ...statistical, ...DOCUMENT_FIELDS].some(field => fieldsInError.has(field)) ? STEP_SCAN : null;
}

function initialStayGuestsForCheckIn(...args: Parameters<typeof initialStayGuests>): StayGuestFormValues[] {
  const guests = initialStayGuests(...args);
  const savedType = args[0]?.[0]?.type;
  if (guests.length > 1 && savedType !== 'HeadOfFamily' && savedType !== 'HeadOfGroup') {
    guests[0].type = 'HeadOfGroup';
    for (const guest of guests.slice(1)) guest.type = followerTypeOf('HeadOfGroup');
  }
  return guests;
}

function emptyForm(): PublicCheckInFormValues {
  return {
    guests: [stayGuestDefaults('SingleGuest')],
    marketingConsentEmail: false,
    marketingConsentWhatsApp: false,
    marketingEmail: '',
  };
}

export function CheckInPage() {
  const { token = '' } = useParams<{ token: string }>();
  return <GuestCheckInFlow key={token} token={token} />;
}

function GuestCheckInFlow({ token }: { token: string }) {
  const { t } = useTranslation();
  const { data: context, isLoading, isError, refetch } = useCheckInContext(token);
  const submitCheckIn = useSubmitGuestCheckIn(token);
  const saveLanguage = useSetCheckInLanguage(token);
  // The identity check (CHK-11): its state lives here, so that going back and forth between the steps keeps where the guest is in it.
  const identity = useIdentityVerification(token, context?.identityVerification);
  // The tourist tax (E25/F01/US02/T01): asked only while the flag is on and the link is known; with the flag off nothing is asked and nothing changes on the page. The page has
  // the step while the API offers the payment (a 404 or a 409 is «not offered», whatever an earlier answer left in the cache) or when it cannot be read and the guest may try again.
  const [searchParams, setSearchParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const taxOffered = isFeatureEnabled(flags, 'touristTaxOnlinePayment');
  const taxRead = useGuestTouristTax(token, taxOffered && Boolean(context));
  const taxAvailability = guestTaxAvailability({
    enabled: taxOffered,
    isPending: taxRead.isPending,
    isError: taxRead.isError,
    error: taxRead.error,
    hasData: taxRead.data !== undefined,
  });
  const taxView = taxAvailability === 'ready' ? (taxRead.data ?? null) : null;
  const [showDetails, setShowDetails] = useState(false);
  // The step the guest moved to; `null` until they move. The guest who came through the door of the property (`?step=identity`, E22/F02/US01/T01) starts at the identity step once the API offers one;
  // any other address starts at the first step. From the first move on, the guest's own choice is what counts.
  const [step, setStep] = useState<number | null>(null);
  const steps = stepsOf(identity.progress !== null, taxAvailability === 'ready' || taxAvailability === 'failed');
  const startStep = searchParams.get('step') === IDENTITY_STEP_PARAM && steps.includes(STEP_IDENTITY) ? STEP_IDENTITY : STEP_SCAN;
  const wantedStep = step ?? startStep;
  // A step that went away (the verification or the tax payment was switched off while the page was open) leaves the guest at the step that follows it.
  const current = steps.includes(wantedStep) ? wantedStep : stepAfterGone(wantedStep, steps);
  // The payment cannot be made (the server says it is not offered, e.g. the platform key is not there): the backend then does not hold the lock code either, so the guest is never kept out.
  const [taxCannotPay, setTaxCannotPay] = useState(false);
  // The organization asks for the tax before the lock code and something can still be paid: the guest stays at the step until the server records the payment.
  const taxBlocksNext = current === STEP_TAX && taxView !== null && blocksNextStep(taxView) && !taxCannotPay;
  // The guest's confirmation of the payment is under way: «Indietro» and «Avanti» wait for it, so the step is not left while the money moves.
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
  const verifyingPhotos = useRef<Partial<DocumentPhotos> | null>(null);
  const savedCompanions = useRef<StayGuestFormValues[]>([]);
  const [privacyRead, setPrivacyRead] = useState(false);
  useEffect(() => {
    if (!identity.progress || identity.concluded || submitted) verifyingPhotos.current = null;
  }, [identity.progress, identity.concluded, submitted]);
  const takeVerifyingPhoto = useCallback((side: 'front' | 'back') => {
    const photos = verifyingPhotos.current;
    if (!photos) return null;
    const photo = photos[side] ?? null;
    if (side === 'front' && photos.back) verifyingPhotos.current = { back: photos.back };
    else if (side === 'back' && photos.front) verifyingPhotos.current = { front: photos.front };
    else verifyingPhotos.current = null;
    return photo;
  }, []);
  const formElement = useRef<HTMLFormElement>(null);

  // The page opens in the language the API resolved (the guest's earlier choice, else the browser's, else Italian) until the guest chooses.
  const locale = chosenLocale ?? resolveGuestLocale(context?.language);
  // The texts of a language that cannot be loaded (the network): the page stays in the language it has and says so.
  const keepLocale = useCallback((stayedIn: GuestLocale) => {
    setChosenLocale(stayedIn);
    setLanguageNotLoaded(true);
  }, []);
  useGuestPageLocale(locale, keepLocale);
  const sessionOpen = Boolean(context) && !context?.completed;

  // The statistical fields are asked only where the region requires them (data minimization): none while the page does not know.
  const statisticalFields = useMemo(() => requiredStatisticalFields(context?.requiredGuestFields), [context?.requiredGuestFields]);
  const schema = useMemo(() => createPublicCheckInFormSchema(statisticalFields), [statisticalFields]);

  const form = useForm<PublicCheckInFormValues>({
    resolver: zodResolver(schema),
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
    const initial = initialStayGuestsForCheckIn(context.guests, context.declaredGuests);
    const onlyHead = initial[0].type === 'HeadOfGroup' && (context.declaredGuests ?? 1) > 1;
    savedCompanions.current = onlyHead ? initial.slice(1) : [];
    reset({
      guests: onlyHead ? initial.slice(0, 1) : initial,
      marketingConsentEmail: false,
      marketingConsentWhatsApp: false,
      marketingEmail: '',
    });
  }, [context, reset]);

  // After a failed "Next" or submit the focus goes to the first field in error (NF-11); the fields that are not plain inputs
  // (the official lists) have no reference in the form, so the page looks for the first one marked invalid.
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
    // Only an open session has a language to save: after the check-in, or with a wrong link, the choice is just for this page.
    if (sessionOpen) saveLanguage.mutate(next, { onError: () => setLanguageNotSaved(true) });
  };

  const changeLeaderType = (type: StayGuestType) => {
    const [head, ...companions] = getValues('guests');
    if (type === 'HeadOfGroup' && (context?.declaredGuests ?? 1) > 1) {
      if (companions.length) savedCompanions.current = companions;
      replace([{ ...head, type }]);
      return;
    }
    const others = companions.length ? companions : savedCompanions.current;
    replace([{ ...head, type }, ...others.map(guest => ({ ...guest, type: followerTypeOf(type) }))]);
    savedCompanions.current = [];
  };

  const addGuest = () => append(stayGuestDefaults(followerTypeOf(getValues('guests.0.type'))));

  const stepPaths = (currentStep: number): FormPath[] => {
    const current = getValues('guests');
    if (currentStep === STEP_SCAN) return [...personalPaths(current, statisticalFields), ...documentPaths(current)];
    if (currentStep === STEP_CONSENTS) return ['marketingConsentEmail', 'marketingConsentWhatsApp', 'marketingEmail'];
    return [];
  };

  // A failed attempt asks for the focus on the first field in error and for the announcement of how many there are.
  const reportProblems = () => setFocusRequest((n) => n + 1);
  const problemCount = countFieldErrors(form.formState.errors);

  const declaredGuests = guests?.[0]?.type === 'HeadOfGroup' ? 1 : (context?.declaredGuests ?? 1);
  const validateDetails = async () => {
    const valid = await trigger(stepPaths(STEP_SCAN));
    const extra = officialListIssues(getValues('guests'), context?.availableCodeTables ?? []);
    extra.forEach(issue => setError(`guests.${issue.index}.${issue.field}`, { type: 'official', message: issue.message }));
    const entries = getValues('guests');
    const expected = Math.min(MAX_STAY_GUESTS, context?.declaredGuests ?? 1);
    if (entries[0]?.type === 'HeadOfGroup' && expected === 1) {
      setError('guests.0.type', { type: 'validate', message: 'checkin.validation.type.headWithoutMembers' });
      return false;
    }
    return valid && extra.length === 0 && entries.length === declaredGuests;
  };

  const goNext = async () => {
    // The identity check goes on only when it is over: it passed, or a person was asked and has it (the way to a person is always open).
    if (current === STEP_IDENTITY && !identity.concluded) return;
    // The tax the organization asks for before the lock code goes on only when the server has recorded it, and nothing goes on while the payment is being confirmed.
    if (taxBlocksNext || taxPaying) return;
    const valid = current === STEP_SCAN ? await validateDetails() : await trigger(stepPaths(current));
    if (valid) setStep(steps[Math.min(totalSteps - 1, stepIndex + 1)]);
    else reportProblems();
  };

  const bindOfficial = async (
    index: number,
    list: AlloggiatiCodeList,
    query: string | null | undefined,
    nameField: 'documentTypeLabel' | 'birthComuneName' | 'birthCountryName' | 'citizenshipName' | 'documentIssuePlaceName',
    codeField: 'documentTypeCode' | 'birthComuneCode' | 'birthCountryCode' | 'citizenshipCode' | 'documentIssuePlaceCode',
  ) => {
    if (query) setValue(`guests.${index}.${codeField}`, '', { shouldDirty: true });
    if (!query || !isListAvailable(codeSource, list)) return;
    const entries = await codeSource.search(list, query).catch(() => []);
    const norm = (value: string) => value.trim().toLocaleLowerCase('it');
    const hit = entries.find((entry) => norm(entry.code) === norm(query) || norm(entry.description) === norm(query) || (entry.citizenshipLabel != null && norm(entry.citizenshipLabel) === norm(query)));
    if (!hit) return;
    setValue(`guests.${index}.${nameField}`, hit.description, { shouldDirty: true });
    setValue(`guests.${index}.${codeField}`, hit.code, { shouldDirty: true });
    if (hit.province && nameField === 'birthComuneName') setValue(`guests.${index}.birthProvince`, hit.province, { shouldDirty: true });
  };

  const applyDocument = async (result: CheckInDocumentReadResult, photos: DocumentPhotos) => {
    const index = result.guestPosition;
    const guest = result.guest;
    if (!guest || index == null || !getValues('guests')[index]) {
      setScanMessage(t('checkin.scanMismatch'));
      return;
    }
    const booked = context?.guests?.[index];
    if (!booked) return;
    if (!identity.concluded && context?.identityVerification?.verifyingGuestPosition === index) verifyingPhotos.current = photos;
    const write = (field: keyof StayGuestFormValues, value: string | null | undefined) => {
      if (value) setValue(`guests.${index}.${field}`, value, { shouldDirty: true });
    };
    write('firstName', booked.firstName);
    write('lastName', booked.lastName);
    if (guest.gender === 'Male' || guest.gender === 'Female') write('gender', guest.gender);
    write('dateOfBirth', guest.dateOfBirth);
    const bornInItaly = guest.bornInItaly ?? (guest.birthProvince ? true : undefined);
    if (bornInItaly === true) {
      setValue(`guests.${index}.bornInItaly`, 'yes', { shouldDirty: true });
      write('birthComuneName', guest.birthPlace);
      write('birthProvince', guest.birthProvince);
    } else if (bornInItaly === false) {
      setValue(`guests.${index}.bornInItaly`, 'no', { shouldDirty: true });
      write('birthCountryName', guest.birthPlace);
    }
    write('citizenshipName', guest.citizenship);
    let officialKind: string | undefined;
    if (guest.documentKind === 'Passport' || guest.documentKind === 'IdentityCard' || guest.documentKind === 'DriversLicense') {
      if (isListAvailable(codeSource, 'documenti')) {
        officialKind = { Passport: 'PASOR', IdentityCard: 'IDENT', DriversLicense: 'PATEN' }[guest.documentKind];
        setValue(`guests.${index}.documentType`, '', { shouldDirty: true });
        setValue(`guests.${index}.documentTypeLabel`, '', { shouldDirty: true });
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
      bornInItaly === true && bindOfficial(index, 'comuni', guest.birthPlace, 'birthComuneName', 'birthComuneCode'),
      bornInItaly === false && bindOfficial(index, 'stati', guest.birthPlace, 'birthCountryName', 'birthCountryCode'),
      bindOfficial(index, 'stati', guest.citizenship, 'citizenshipName', 'citizenshipCode'),
      bindOfficial(index, 'luoghi', guest.issuePlace, 'documentIssuePlaceName', 'documentIssuePlaceCode'),
    ]);
    setScanMessage(t('checkin.scanReadOk', { name: [booked.firstName, booked.lastName].join(' ') }));
  };

  const readDocument = async (photos: DocumentPhotos, type: ScannedDocumentType) => {
    setReadingDocument(true);
    setScanMessage(null);
    try {
      const prepare = async (file: File) => {
        const result = await prepareDocumentPhoto(file, { withSelfie: true });
        return result.ok
          ? { file: result.blob === file ? file : new File([result.blob], 'document.jpg', { type: result.blob.type }) }
          : { problem: result.problem };
      };
      const [front, back] = await Promise.all([prepare(photos.front), photos.back && prepare(photos.back)]);
      if (!front.file || (back && !back.file)) {
        setScanMessage(t(`checkin.identity.problem.${front.problem ?? back?.problem}`));
        return;
      }
      const result = await publicCheckinApi.readDocument(token, front.file, back?.file);
      if (!result.read || !result.guest || result.guestPosition == null || !getValues('guests')[result.guestPosition] || !context?.guests?.[result.guestPosition]) {
        setScanMessage(t(result.reason === 'guest_mismatch' || result.read ? 'checkin.scanMismatch' : scanReasonKey(result.reason)));
        return;
      }
      await applyDocument(
        { ...result, guest: { ...result.guest, documentKind: result.guest.documentKind ?? type } },
        { front: front.file, back: back?.file },
      );
      if (result.confirmGuest) {
        const booked = context.guests[result.guestPosition];
        setScanMessage(t('checkin.scanConfirm', {
          read: [result.guest.firstName, result.guest.lastName].join(' '),
          name: [booked.firstName, booked.lastName].join(' '),
        }));
      }
      setShowDetails(true);
      if (!(await validateDetails())) reportProblems();
    } catch (error) {
      setScanMessage(getHttpStatus(error) === 413
        ? t('checkin.identity.problem.too_large')
        : getProblemMessage(error, t) ?? t('checkin.scanUnread'));
    } finally {
      setReadingDocument(false);
    }
  };

  const onSubmit = handleSubmit(
    async (values) => {
      if (current !== STEP_CONSENTS || !privacyRead || (identity.progress && !identity.concluded)) return;
      setSubmitError(null);
      try {
        const result = await submitCheckIn.mutateAsync({
          ...toPublicCheckInSubmitRequest(values, { statisticalFields }),
          privacyNoticeAcknowledged: privacyRead,
        });
        setCompletedAccessCode(result.accessCode ?? null);
        submitCheckIn.reset();
        setSubmitted(true);
      } catch (error) {
        // Already submitted (e.g. from another tab): reload the context, which now shows the completed state.
        if (getHttpStatus(error) === 409) {
          await refetch();
          return;
        }

        const current = getValues('guests');
        // The 400 carries the key of each message (`codes`): the page writes it in its own language, and shows the message of the server
        // only for a key it does not know.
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
      }
    },
    (errors) => {
      // The fields in error may be on a step the guest has left, or never reached: they are taken to the first one that has something to correct.
      const target = firstStepWithProblems(errors, statisticalFields);
      if (target === STEP_SCAN) setShowDetails(true);
      if (target !== null && target !== current) setStep(target);
      reportProblems();
    },
  );

  const switcher = (
    <div className="space-y-1">
      <LanguageSwitcher
        value={locale}
        onChange={chooseLanguage}
        locales={offeredGuestLocales(context?.supportedLanguages)}
      />
      {languageNotSaved && (
        <p role="status" className="text-right text-xs text-muted-foreground" data-testid="checkin-language-not-saved">
          {t('checkin.language.notSaved')}
        </p>
      )}
      {languageNotLoaded && (
        <p role="status" className="text-right text-xs text-muted-foreground" data-testid="checkin-language-not-loaded">
          {t('checkin.language.loadFailed')}
        </p>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <GuestPageFrame switcher={switcher}>
        <LoadingScreen message={t('checkin.loading')} className="h-64" />
      </GuestPageFrame>
    );
  }

  if (isError || !context) {
    return (
      <GuestPageFrame switcher={switcher}>
        <Card className="mx-auto w-full max-w-md">
          <CardHeader>
            <CardTitle>{t('checkin.invalidLink')}</CardTitle>
            <CardDescription>{t('checkin.invalidLinkDescription')}</CardDescription>
          </CardHeader>
        </Card>
      </GuestPageFrame>
    );
  }

  if (searchParams.get('invoice') === '1') {
    return <GuestPageFrame switcher={switcher}><GuestInvoiceForm token={token} context={context} /></GuestPageFrame>;
  }

  if (submitted || context.completed || COMPLETE_STATUSES.has(context.status)) {
    // A completed check-in still pays its tax (the server allows it): what can still be paid, and what was paid, is under the card, when the API offers the payment.
    const taxStillToSay = taxView !== null && isShownOnCompletedCheckIn(guestTaxOutlook(taxView));
    return (
      <GuestPageFrame switcher={switcher} testId="checkin-success">
        <Card className="mx-auto w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 space-y-4">
            <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" />
            <h1 className="text-2xl font-bold">
              {submitted ? t('checkin.successTitle') : t('checkin.alreadyCompletedTitle')}
            </h1>
            <p className="text-muted-foreground">
              {submitted ? t('checkin.successDescription') : t('checkin.alreadyCompletedDescription')}
            </p>
            {context.propertyName && <p className="text-sm font-medium">{context.propertyName}</p>}
            {completedAccessCode && (
              <section className="space-y-2" aria-labelledby="completed-access-code-heading">
                <h2 id="completed-access-code-heading" className="font-medium">{t('checkin.identity.result.ok.codeLabel')}</h2>
                <p className="break-all rounded-xl bg-muted p-4 font-mono text-3xl font-bold" data-testid="checkin-completed-access-code">{completedAccessCode}</p>
              </section>
            )}
          </CardContent>
        </Card>
        {taxStillToSay && (
          <Card className="mx-auto w-full max-w-md" data-testid="checkin-completed-tourist-tax">
            <CardHeader>
              <CardTitle>{t('checkin.touristTax.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <TouristTaxStep token={token} view={taxView} refetch={taxRead.refetch} fetching={taxRead.isFetching} completed />
            </CardContent>
          </Card>
        )}
      </GuestPageFrame>
    );
  }

  const leaders = fields
    .map((field, index) => ({ field, index }))
    .filter(({ index }) => guests[index] && requiresDocument(guests[index].type));

  return (
    <GuestPageFrame switcher={null} testId="checkin-page">
      <Card className="mx-auto w-full max-w-[408px] gap-0 rounded-[20px] p-3 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <div className="min-w-0">
            <h1 className="font-semibold">{t('checkin.guestCheckIn')}</h1>
            <p className="break-words text-sm text-muted-foreground">{context.propertyName}</p>
            {context.checkInDate && context.checkOutDate && (
              <p className="text-sm text-muted-foreground">
                {formatDate(context.checkInDate)} – {formatDate(context.checkOutDate)}
              </p>
            )}
          </div>
          {switcher}
        </header>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-muted" data-testid="checkin-progress" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${(stepIndex + 1) / totalSteps * 100}%` }} />
        </div>
        <CardHeader className="gap-1 px-0 pt-5 pb-3">
          <CardDescription className="text-primary">{t('checkin.stepOf', { step: stepIndex + 1, total: totalSteps })}</CardDescription>
          <CardTitle className="text-2xl leading-tight">
            {current === STEP_SCAN && t('checkin.stepScan')}
            {current === STEP_TAX && t('checkin.touristTax.title')}
            {current === STEP_IDENTITY && t('checkin.stepIdentity')}
            {current === STEP_CONSENTS && t('checkin.stepConsents')}
          </CardTitle>

        </CardHeader>
        <CardContent className="px-0">
          <FormProvider {...form}>
            <form ref={formElement} onSubmit={onSubmit} autoComplete="off" className="space-y-4" data-testid="guest-data-form">
              {/* A new element each time, so a second failed attempt is announced again. */}
              <p key={focusRequest} role="status" className="sr-only" data-testid="checkin-announcement">
                {focusRequest > 0 && problemCount > 0 ? t('checkin.errors.summary', { count: problemCount }) : null}
              </p>
              {current === STEP_SCAN && !showDetails && (
                <DocumentReadStep
                  reading={readingDocument}
                  message={scanMessage}
                  onDiscard={() => setScanMessage(null)}
                  onPhotos={(photos, type) => { void readDocument(photos, type); }}
                  onManual={() => setShowDetails(true)}
                />
              )}
              {current === STEP_SCAN && showDetails && (
                <div className="space-y-4 [&_[aria-invalid=true]]:border-destructive">
                  {scanMessage && <p role="status" className="rounded-xl bg-muted/60 p-3 text-sm">{scanMessage}</p>}
                  <Button type="button" variant="outline" onClick={() => setShowDetails(false)}>
                    {t('checkin.scanTakeAnother')}
                  </Button>
                  {fields.length !== declaredGuests && (
                    <p className="text-sm text-orange-700" data-testid="checkin-guest-count-mismatch">
                      {t('checkin.guestCountMismatch', { count: declaredGuests })}
                    </p>
                  )}
                  {fields.map((field, index) => (
                    <StayGuestPersonalFields
                      key={field.id}
                      index={index}
                      arrivalDate={context.checkInDate}
                      source={codeSource}
                      requiredFields={statisticalFields}
                      bookedName={context.guests?.[index]}
                      onLeaderTypeChange={index === 0 ? changeLeaderType : undefined}
                      onRemove={index > 0 && index >= (context.guests?.length ?? 0) ? () => remove(index) : undefined}
                    />
                  ))}
                  {fields.length < Math.min(MAX_STAY_GUESTS, declaredGuests) && (
                    <Button type="button" variant="outline" onClick={addGuest} data-testid="checkin-add-guest">
                      <UserPlus className="mr-2 h-4 w-4" />
                      {t('checkin.addGuest')}
                    </Button>
                  )}
                  {leaders.map(({ field, index }) => (
                    <StayGuestDocumentFields key={field.id} index={index} source={codeSource} />
                  ))}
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
              {current === STEP_IDENTITY && <IdentityStep identity={identity} token={token} takePhoto={takeVerifyingPhoto} />}
              {current === STEP_CONSENTS && (
                <ConsentStep
                  privacyRead={privacyRead}
                  onPrivacyRead={setPrivacyRead}
                  privacyNoticeVersion={context.privacyNoticeVersion}
                  privacyNoticeOrgSlug={context.privacyNoticeOrgSlug}
                  marketingConsentVersion={context.marketingConsentVersion}
                />
              )}
              {submitError && (
                <p role="alert" className="text-sm text-destructive" data-testid="checkin-submit-error">
                  {submitError}
                </p>
              )}
              {(current !== STEP_SCAN || showDetails) && (
              <div className="flex flex-wrap justify-between gap-2 border-t pt-3">
                {stepIndex > 0 && <Button type="button" variant="outline" onClick={() => setStep(steps[Math.max(0, stepIndex - 1)])} disabled={identity.busy || taxPaying}>
                  <ChevronLeft className="mr-1 h-4 w-4" />{t('checkin.back')}
                </Button>}
                {current !== STEP_CONSENTS ? (
                  // Own key: the same DOM button must not turn from "button" to "submit" during the click that moves
                  // to the last step, or the browser submits the form and the privacy notice is never shown.
                  <Button
                    key="checkin-next"
                    type="button"
                    onClick={goNext}
                    disabled={(current === STEP_SCAN && readingDocument) || (current === STEP_IDENTITY && (!identity.concluded || identity.busy)) || taxBlocksNext || taxPaying}
                    data-testid="checkin-next"
                  >
                    {t('checkin.next')}<ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button key="checkin-submit" type="submit" disabled={submitCheckIn.isPending || !privacyRead} data-testid="checkin-submit">
                    {submitCheckIn.isPending ? t('checkin.saving') : t('checkin.submit')}
                  </Button>
                )}
              </div>
              )}
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </GuestPageFrame>
  );
}
