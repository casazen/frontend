import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, Camera, RotateCcw, RotateCw } from 'lucide-react';
import { rotateDocumentPhoto } from '@/lib/image-capture';
import { DocumentCameraGuide } from './document-camera-guide';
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

interface ChosenPhoto {
  file: File;
  url: string;
  /** Quarter turns the guest asked for, clockwise. */
  turns: number;
}

interface DocumentReadStepProps {
  reading: boolean;
  review: string | null;
  onConfirm: () => void;
  message: string | null;
  readCount: number;
  onFile: (file: File) => void;
  onManual: () => void;
  onContinue: () => void;
  /** The property keeps no image of the document (canton Ticino, decision D6): the step says the photo is not stored. Nothing is said otherwise. */
  notArchived?: boolean;
  prefill?: DocumentPrefill | null;
  onConfirmPrefill?: (values: PrefillValues) => void;
  onDiscardPrefill?: () => void;
  /** Offered when an AI provider may read the fields the server cannot: the guest chooses between the automatic validation (the consent is the choice itself, never a box ticked beforehand) and the reading on the server alone. */
  aiReview?: { consent: boolean; onConsentChange: (consent: boolean) => void };
  /** The side of a two-sided document still to send: the step goes on only when both are read. */
  pendingSide?: 'front' | 'back' | null;
  /** With the identity verification on, the photo is taken with the guided camera (the one the verification asks for), so the same pictures serve the reading and the verification. */
  guidedCamera?: { onPhoto: (file: File, fingerprint: string | null) => Promise<boolean> };
}

export function DocumentReadStep({
  review,
  onConfirm,
  reading,
  message,
  readCount,
  onFile,
  onManual,
  onContinue,
  notArchived = false,
  prefill = null,
  onConfirmPrefill,
  onDiscardPrefill,
  aiReview,
  pendingSide = null,
  guidedCamera,
}: DocumentReadStepProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<ChosenPhoto | null>(null);
  const [aiChosen, setAiChosen] = useState(false);
  const [uploadAllowed, setUploadAllowed] = useState(false);
  const choosingAi = Boolean(guidedCamera && aiReview && !aiChosen);
  const showAiChoice = choosingAi || Boolean(aiReview && !guidedCamera);
  const previewUrl = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  const choose = (file: File) => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    setChosen({ file, url: previewUrl.current, turns: 0 });
  };

  const send = async () => {
    if (!chosen) return;
    const photo = chosen;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setChosen(null);
    let ready = photo.file;
    try {
      ready = await rotateDocumentPhoto(photo.file, photo.turns);
    } catch {
      // A browser that cannot turn the picture sends it as it is: the reading tells whether it is upright.
    }
    onFile(ready);
  };

  return (
    <div className="space-y-4" data-testid="checkin-document-step">
      <p className="text-sm text-muted-foreground">{t('checkin.scanIntro')}</p>
      <p className="text-sm" data-testid="checkin-document-orientation">{t('checkin.scanOrientationIntro')}</p>
      {aiReview && !chosen && (
        <div className="space-y-1 rounded-md border p-3" data-testid="checkin-ai-consent">
          <p className="text-sm font-medium">{t('checkin.aiReviewIntro')}</p>
          <p className="text-xs text-foreground/70">{t('checkin.aiReviewConsentDetail')}</p>
        </div>
      )}
      {guidedCamera && !chosen && !choosingAi && (
        <DocumentCameraGuide
          side={pendingSide ?? 'front'}
          busy={reading}
          onPhoto={guidedCamera.onPhoto}
          looksLikeTheFront={() => false}
        />
      )}
      {guidedCamera && !chosen && !choosingAi && !uploadAllowed && (
        <Button type="button" variant="ghost" onClick={() => setUploadAllowed(true)} data-testid="checkin-document-camera-problem">
          {t('checkin.scanCameraProblem')}
        </Button>
      )}
      {(!guidedCamera || uploadAllowed || chosen || choosingAi) && (
      <div className="rounded-md border border-dashed p-6 text-center space-y-3">
        <Camera className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
        <input
          ref={inputRef}
          id={inputId}
          disabled={reading}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('checkin.scanButton')}
          data-testid="checkin-document-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) choose(file);
          }}
        />
        {chosen ? (
          <div className="space-y-3" data-testid="checkin-document-preview">
            <img
              src={chosen.url}
              alt={t('checkin.scanPreviewAlt')}
              className="mx-auto max-h-64 max-w-full rounded-md object-contain transition-transform"
              style={{ transform: `rotate(${chosen.turns * 90}deg)` }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" onClick={() => setChosen({ ...chosen, turns: chosen.turns - 1 })} data-testid="checkin-document-rotate-left">
                <RotateCcw className="size-4" aria-hidden="true" />
                {t('checkin.scanRotateLeft')}
              </Button>
              <Button type="button" variant="outline" onClick={() => setChosen({ ...chosen, turns: chosen.turns + 1 })} data-testid="checkin-document-rotate-right">
                <RotateCw className="size-4" aria-hidden="true" />
                {t('checkin.scanRotateRight')}
              </Button>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" disabled={reading} onClick={() => void send()} data-testid="checkin-document-confirm">
                {t('checkin.scanUsePhoto')}
              </Button>
              <Button type="button" variant="ghost" disabled={reading} onClick={() => inputRef.current?.click()} data-testid="checkin-document-choose-other">
                {t('checkin.scanChooseOther')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {showAiChoice && aiReview ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button
                  type="button"
                  disabled={reading}
                  onClick={() => {
                    aiReview.onConsentChange(true);
                    if (guidedCamera) setAiChosen(true);
                    else inputRef.current?.click();
                  }}
                  aria-describedby={hintId}
                  data-testid="checkin-document-pick-ai"
                >
                  {reading ? t('checkin.scanReading') : t('checkin.aiReviewChooseAi')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={reading}
                  onClick={() => {
                    aiReview.onConsentChange(false);
                    if (guidedCamera) setAiChosen(true);
                    else inputRef.current?.click();
                  }}
                  data-testid="checkin-document-pick-local"
                >
                  {t('checkin.aiReviewChooseLocal')}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant={readCount > 0 || guidedCamera ? 'outline' : 'default'}
                disabled={reading}
                onClick={() => inputRef.current?.click()}
                aria-describedby={hintId}
                data-testid="checkin-document-pick"
              >
                {reading ? t('checkin.scanReading') : guidedCamera ? t('checkin.scanUploadInstead') : pendingSide ? t(`checkin.scanSend.${pendingSide}`) : readCount > 0 ? t('checkin.scanAnother') : t('checkin.scanButton')}
              </Button>
            )}
            <p id={hintId} className="text-xs text-foreground/70" data-testid="checkin-document-hint">{t('checkin.scanHint')}</p>
          </>
        )}
        {notArchived && (
          <p className="text-xs font-medium" data-testid="checkin-document-not-archived">
            {t('checkin.identity.documentNotArchived')}
          </p>
        )}
      </div>
      )}
      {prefill && onConfirmPrefill && (
        <DocumentPrefillPanel prefill={prefill} busy={reading} onConfirm={onConfirmPrefill} onDiscard={onDiscardPrefill} />
      )}
      {review && <div role="status" className="space-y-2">
        <p>{review}</p>
        <Button type="button" onClick={onConfirm} disabled={reading}>{t('checkin.scanConfirmButton')}</Button>
      </div>}
      {pendingSide && !review && !prefill && (
        <p className="text-sm font-medium" role="status" data-testid="checkin-document-pending-side">
          {t(`checkin.scanNeedSide.${pendingSide}`)}
        </p>
      )}
      {message && (
        <p className="text-sm" role="status" data-testid="checkin-document-message">
          {message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button type="button" variant="ghost" disabled={reading} onClick={onManual} data-testid="checkin-enter-manually">
          {t('checkin.scanManual')}
        </Button>
        {readCount > 0 && (
          <Button type="button" disabled={reading || !!review || !!prefill || pendingSide !== null} onClick={onContinue} data-testid="checkin-scan-continue">
            {t('checkin.next')}
          </Button>
        )}
      </div>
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
