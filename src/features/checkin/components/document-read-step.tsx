import { useId, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, ChevronRight } from 'lucide-react';
import cardFront from '@/assets/checkin/card-front.png';
import cardBack from '@/assets/checkin/card-back.png';
import passportPage from '@/assets/checkin/passport.png';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { getDocumentTypeLabel, getGenderLabel } from '@/lib/i18n-labels';
import {
  PREFILL_DOCUMENT_KINDS,
  PREFILL_INPUT,
  prefillFieldKey,
  type DocumentPrefill,
  type PrefillRow,
  type PrefillValues,
} from '../lib/document-prefill';
import { ALLOGGIATI_GENDERS } from '../schemas/checkin.schema';
import { ID1_CARD_RATIO } from '../lib/document-guidance';
import { ContinueOnPhone } from './continue-on-phone';
import { DocumentCameraGuide } from './document-camera-guide';

// A long label wraps on a phone instead of running off the screen.
const WRAPPING_BUTTON = 'h-auto min-h-11 w-full whitespace-normal py-2.5 text-center sm:w-auto';

interface DocumentReadStepProps {
  reading: boolean;
  review: string | null;
  onConfirm: () => void;
  /** The guest says the name read on the document is not theirs: the reading is dropped and the data are typed by hand. */
  onReject: () => void;
  message: string | null;
  readCount: number;
  /** A frame of the document the guided camera took: the document is photographed live, a photo from the gallery is not accepted. Resolves `true` when the frame was handled. */
  onPhoto: (file: File, fingerprint: string | null, canTryBack: boolean, captureSide: 'front' | 'back' | 'single') => Promise<boolean>;
  onManual: () => void;
  onContinue: () => void;
  /** The property keeps no image of the document (canton Ticino, decision D6): the step says the photo is not stored. Nothing is said otherwise. */
  notArchived?: boolean;
  keepsPhotoForIdentity?: boolean;
  prefill?: DocumentPrefill | null;
  onConfirmPrefill?: (values: PrefillValues) => void;
  onDiscardPrefill?: () => void;
  /** Offered when an AI provider may read the fields the server cannot: the guest chooses between the automatic validation (the consent is the choice itself, never a box ticked beforehand) and the reading on the server alone. */
  aiReview?: { consent: boolean; onConsentChange: (consent: boolean) => void };
  /** The side of a two-sided document still to send: the step goes on only when both are read. */
  pendingSide?: 'front' | 'back' | null;
}

export function DocumentReadStep({
  review,
  onConfirm,
  onReject,
  reading,
  message,
  readCount,
  onPhoto,
  onManual,
  onContinue,
  notArchived = false,
  keepsPhotoForIdentity = false,
  prefill = null,
  onConfirmPrefill,
  onDiscardPrefill,
  aiReview,
  pendingSide = null,
}: DocumentReadStepProps) {
  const { t } = useTranslation();
  const [aiChosen, setAiChosen] = useState(false);
  const [documentKind, setDocumentKind] = useState<(typeof PREFILL_DOCUMENT_KINDS)[number] | null>(null);
  const choosingDocument = documentKind === null && !pendingSide && !prefill && !review && readCount === 0;
  const choosingAi = Boolean(aiReview && !aiChosen);

  const choose = (consent: boolean) => {
    aiReview?.onConsentChange(consent);
    setAiChosen(true);
  };

  return (
    <div className="space-y-4" data-testid="checkin-document-step">
      {choosingDocument && <p className="text-sm text-muted-foreground">{t('checkin.scanIntro')}</p>}
      {choosingDocument && keepsPhotoForIdentity && <p className="text-sm text-muted-foreground">{t('checkin.scanTemporaryIdentityPhoto')}</p>}
      {choosingDocument ? (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">{t('checkin.scanChooseDocument')}</legend>
          <div className="grid divide-y border-y @2xl:grid-cols-3 @2xl:divide-x @2xl:divide-y-0">
            {PREFILL_DOCUMENT_KINDS.map(kind => (
              <Button key={kind} type="button" variant="ghost" className="h-auto min-h-12 w-full justify-between gap-3 whitespace-normal rounded-none px-3 py-3 text-start"
                data-testid={`checkin-scan-type-${kind}`} onClick={() => setDocumentKind(kind)}>
                {getDocumentTypeLabel(kind, t)}<ChevronRight aria-hidden="true" className="size-4 shrink-0" />
              </Button>
            ))}
          </div>
        </fieldset>
      ) : choosingAi ? (
        <div className="space-y-3 rounded-md border p-3" data-testid="checkin-ai-consent">
          <div className="space-y-1">
            <p className="text-sm font-medium">{t('checkin.aiReviewIntro')}</p>
            <p className="text-xs text-foreground/70">{t('checkin.aiReviewConsentDetail')}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" disabled={reading} onClick={() => choose(true)} className={WRAPPING_BUTTON} data-testid="checkin-document-pick-ai">
              {t('checkin.aiReviewChooseAi')}
            </Button>
            <Button type="button" variant="outline" disabled={reading} onClick={() => choose(false)} className={WRAPPING_BUTTON} data-testid="checkin-document-pick-local">
              {t('checkin.aiReviewChooseLocal')}
            </Button>
          </div>
        </div>
      ) : !prefill && !review && (
        <>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 space-y-1" aria-live="polite">
              <h3 className="text-lg font-semibold" data-testid={pendingSide ? 'checkin-document-pending-side' : undefined}>
                {documentKind === 'DriversLicense'
                  ? t(pendingSide === 'back' ? 'checkin.scanLicenceBack' : 'checkin.scanLicenceFront')
                  : t(pendingSide ? `checkin.scanNeedSide.${pendingSide}` : documentKind === 'Passport' ? 'checkin.scanPassport' : 'checkin.scanFront')}
              </h3>
              <p className="text-sm" data-testid="checkin-document-live">{t('checkin.scanLiveIntro')}</p>
            </div>
            <img alt="" width={96} height={72} className="w-20 shrink-0 rounded-lg sm:w-24"
              src={documentKind === 'Passport' ? passportPage : pendingSide === 'back' ? cardBack : cardFront} />
          </div>
          <DocumentCameraGuide key={pendingSide ?? 'front'} side={pendingSide ?? 'front'} busy={reading}
            onPhoto={(file, fingerprint) => onPhoto(file, fingerprint,
              pendingSide === null && (documentKind === 'IdentityCard' || documentKind === 'DriversLicense'),
              pendingSide ?? (documentKind === 'Passport' ? 'single' : 'front'))}
            looksLikeTheFront={() => false}
            readingGuide={{ passport: documentKind === 'Passport', ratio: documentKind === 'Passport' ? 125 / 88 : ID1_CARD_RATIO }} />
        </>
      )}
      {notArchived && (
        <p className="text-xs font-medium" data-testid="checkin-document-not-archived">
          {t('checkin.identity.documentNotArchived')}
        </p>
      )}
      {prefill && onConfirmPrefill && (
        <DocumentPrefillPanel prefill={prefill} busy={reading} onConfirm={onConfirmPrefill} onDiscard={onDiscardPrefill} />
      )}
      {review && <div role="status" className="space-y-2">
        <p>{review}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" onClick={onConfirm} disabled={reading} className={WRAPPING_BUTTON}>{t('checkin.scanConfirmButton')}</Button>
          <Button type="button" variant="outline" onClick={onReject} disabled={reading} className={WRAPPING_BUTTON} data-testid="checkin-scan-reject">
            {t('checkin.scanRejectButton')}
          </Button>
        </div>
      </div>}
      {message && !(pendingSide && message === t(`checkin.scanNeedSide.${pendingSide}`)) && (
        <p className="text-sm font-medium" role="alert" data-testid="checkin-document-message">
          {message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button type="button" variant="ghost" className="min-h-11 justify-start text-primary-text" disabled={reading} onClick={onManual} data-testid="checkin-enter-manually">
          {t('checkin.scanManual')}
        </Button>
        {readCount > 0 && (
          <Button type="button" disabled={reading || !!review || !!prefill || pendingSide !== null} onClick={onContinue} data-testid="checkin-scan-continue">
            {t('checkin.next')}
          </Button>
        )}
      </div>
      {choosingDocument && <ContinueOnPhone />}
    </div>
  );
}

interface DocumentPrefillPanelProps {
  prefill: DocumentPrefill;
  busy: boolean;
  onConfirm: (values: PrefillValues) => void;
  onDiscard?: () => void;
}

/**
 * What the local reading of the document gave, for the guest to check (E71/F02/US01/T02, NF-190): every value is marked «read from the document» and can be changed, and the data the reading did not give
 * are listed, so that the guest knows what the next steps will ask and nothing else. The values are in the state of this panel only: not in a storage, not in the address, and they are gone when the
 * guest confirms (the page puts them in the form, in memory) or drops the reading.
 */
function DocumentPrefillPanel({ prefill, busy, onConfirm, onDiscard }: DocumentPrefillPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [values, setValues] = useState<PrefillValues>(() => Object.fromEntries(prefill.rows.map((row) => [row.name, row.value])));

  const change = (name: PrefillRow['name'], value: string) => setValues((current) => ({ ...current, [name]: value }));

  const keepTheFormUnsent = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') event.preventDefault();
  };

  const asked = [...new Map(prefill.missing.map((name) => [prefillFieldKey(name), name])).entries()];

  return (
    <section className="space-y-4 rounded-md border p-4" aria-labelledby={titleId} onKeyDown={keepTheFormUnsent} data-testid="checkin-prefill">
      <div className="space-y-1">
        <h3 id={titleId} className="text-base font-semibold">
          {t('checkin.prefill.title')}
        </h3>
        <p className="text-sm text-muted-foreground">{t('checkin.prefill.intro')}</p>
      </div>

      {prefill.rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {prefill.rows.map((row) => (
            <Field
              key={row.name}
              label={t(prefillFieldKey(row.name))}
              hint={
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge variant="outline" className="gap-1" data-testid={`checkin-prefill-marker-${row.name}`}>
                    <BadgeCheck className="size-3.5" aria-hidden="true" />
                    {t('checkin.prefill.readFromDocument')}
                  </Badge>
                  {row.source === 'viz' && <span>{t('checkin.prefill.checkIt')}</span>}
                </span>
              }
            >
              {PREFILL_INPUT[row.name] === 'gender' ? (
                <Select value={values[row.name] ?? ''} onChange={(event) => change(row.name, event.target.value)} data-testid={`checkin-prefill-value-${row.name}`}>
                  <option value="">{t('checkin.selectGender')}</option>
                  {ALLOGGIATI_GENDERS.map((gender) => (
                    <option key={gender} value={gender}>
                      {getGenderLabel(gender, t)}
                    </option>
                  ))}
                </Select>
              ) : PREFILL_INPUT[row.name] === 'kind' ? (
                <Select value={values[row.name] ?? ''} onChange={(event) => change(row.name, event.target.value)} data-testid={`checkin-prefill-value-${row.name}`}>
                  <option value="">{t('checkin.selectDocumentType')}</option>
                  {PREFILL_DOCUMENT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {getDocumentTypeLabel(kind, t)}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  type={PREFILL_INPUT[row.name] === 'date' ? 'date' : 'text'}
                  value={values[row.name] ?? ''}
                  onChange={(event) => change(row.name, event.target.value)}
                  autoComplete="off"
                  data-testid={`checkin-prefill-value-${row.name}`}
                />
              )}
            </Field>
          ))}
        </div>
      )}

      {asked.length > 0 ? (
        <div className="space-y-1 rounded-md bg-muted p-3 text-sm" data-testid="checkin-prefill-missing">
          <p className="font-medium">{t('checkin.prefill.missingTitle')}</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {asked.map(([key, name]) => (
              <li key={key} data-testid="checkin-prefill-missing-item" data-field={name}>
                {t(key)}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">{t('checkin.prefill.missingText')}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="checkin-prefill-complete">
          {t('checkin.prefill.complete')}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="button" size="lg" disabled={busy} onClick={() => onConfirm(values)} data-testid="checkin-prefill-confirm">
          {t('checkin.prefill.confirm')}
        </Button>
        {onDiscard && (
          <Button type="button" size="lg" variant="outline" disabled={busy} onClick={onDiscard} data-testid="checkin-prefill-discard">
            {t('checkin.prefill.discard')}
          </Button>
        )}
      </div>
    </section>
  );
}
