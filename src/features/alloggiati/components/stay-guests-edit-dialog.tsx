import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FormProvider, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { getServerFieldErrorsByPath } from '@/lib/server-validation-errors';
import { useReplaceStayGuests } from '@/queries/use-alloggiati';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import type { CheckInWizardGuest } from '@/types/checkin-wizard.types';
import type {
  AlloggiatiGuestRowDto,
  AlloggiatiGuestSummaryDto,
  StayGuestDocumentNumberDto,
} from '@/types/alloggiati.types';
import type { AlloggiatiCodeTable, StayGuestType } from '@/types/public-checkin.types';
import {
  DOCUMENT_KINDS,
  MAX_STAY_GUESTS,
  createStayGuestsFormSchema,
  documentLevelsOf,
  followerTypeOf,
  guestFormPathOf,
  requiredStatisticalFields,
  stayGuestDefaults,
  swissRulesOf,
  type StatisticalGuestField,
  type StayGuestFormValues,
  type StayGuestsFormValues,
  type SwissStayRules,
} from '@/features/checkin/schemas/checkin.schema';
import { StayGuestDocumentFields, StayGuestPersonalFields, VehiclePlateField } from '@/features/checkin/components/stay-guest-fields';
import { DocumentPhotoReader } from '@/features/checkin/components/document-photo-reader';
import type { CodeTableSource } from '@/features/checkin/components/code-table';
import { toGuestsSave } from '@/features/checkin/wizard/lib/checkin-wizard-model';

const ALL_TABLES: AlloggiatiCodeTable[] = ['Comuni', 'Stati', 'Documenti', 'TipiAlloggiato'];

/**
 * Form values of a registered guest, as the host sees it (codes found in the tables). The full document number comes from
 * the audited API call made when the form opens; without it the field starts empty with the masked number as a hint.
 * The residence (and, in Switzerland, the home: street, postal code, town), the document dates, the statistical fields and the tourist tax
 * exemption are not in the row of the summary: they come from the guest of the check-in wizard of the same position. The server takes
 * the list as the whole truth, so a field the form did not carry would be erased by a save.
 * The row carries the document of a single guest or a head only. A member the police file of a Swiss stay notifies (NF-132) has one too: its kind,
 * its place of issue and its number masked are read from the guest of the wizard, so that the host sees it is on file. The audited call of the full
 * numbers answers for the single guests and the heads only, so the number of such a member is typed again.
 */
function stayGuestValuesFromRow(
  row: AlloggiatiGuestRowDto,
  documentNumber: string | undefined,
  saved: CheckInWizardGuest | undefined,
): StayGuestFormValues {
  const bornAbroad = row.bornInItaly === false;
  const documentKindOf = (kind: string | null | undefined) => (kind && (DOCUMENT_KINDS as readonly string[]).includes(kind) ? kind : '');
  const ofRow = row.requiresDocument;
  return {
    type: row.type,
    firstName: row.firstName,
    lastName: row.lastName,
    gender: row.gender === 'Male' || row.gender === 'Female' ? row.gender : '',
    dateOfBirth: row.dateOfBirth?.slice(0, 10) ?? '',
    bornInItaly: row.bornInItaly === true ? 'yes' : bornAbroad ? 'no' : '',
    birthComuneName: row.birthComune,
    birthComuneCode: row.bornInItaly === true ? row.codes.birthComune : null,
    birthProvince: row.birthProvince ?? '',
    birthCountryName: bornAbroad ? row.birthCountry : '',
    birthCountryCode: bornAbroad ? row.codes.birthCountry : null,
    citizenshipName: row.citizenship,
    citizenshipCode: row.codes.citizenship,
    documentType: documentKindOf(ofRow ? row.documentType : saved?.documentType),
    documentTypeCode: ofRow ? row.codes.documentType : (saved?.documentTypeCode ?? null),
    documentTypeLabel: ofRow ? (row.codes.documentTypeDescription ?? '') : (saved?.documentTypeCode ?? ''),
    documentNumber: documentNumber ?? '',
    documentNumberOnFile: documentNumber ? null : ofRow ? row.documentNumberMasked : (saved?.documentNumberMasked ?? null),
    documentIssuePlaceName: ofRow ? row.documentIssuePlace : (saved?.documentIssuePlaceName ?? ''),
    documentIssuePlaceCode: ofRow ? row.codes.documentIssuePlace : (saved?.documentIssuePlaceCode ?? null),
    documentIssuedOn: saved?.documentIssuedOn?.slice(0, 10) ?? '',
    documentExpiresOn: saved?.documentExpiresOn?.slice(0, 10) ?? '',
    residenceInItaly: saved?.residenceInItaly === true ? 'yes' : saved?.residenceInItaly === false ? 'no' : '',
    residenceComuneName: saved?.residenceComuneName ?? '',
    residenceComuneCode: saved?.residenceComuneCode ?? null,
    residenceProvince: saved?.residenceProvince ?? '',
    residenceCountryName: saved?.residenceCountryName ?? '',
    residenceCountryCode: saved?.residenceCountryCode ?? null,
    residenceStreet: saved?.residenceStreet ?? '',
    residencePostalCode: saved?.residencePostalCode ?? '',
    residenceCityName: saved?.residenceCityName ?? '',
    tourismType: saved?.tourismType ?? '',
    travelWay: saved?.travelWay ?? '',
    educationLevel: saved?.educationLevel ?? '',
    taxExemptionCode: saved?.taxExemptionCode ?? '',
  };
}

interface StayGuestsEditDialogProps {
  bookingId: string;
  summary: AlloggiatiGuestSummaryDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StayGuestsEditDialog({ bookingId, summary, open, onOpenChange }: StayGuestsEditDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" data-testid="stay-guests-edit-dialog">
        <DialogHeader>
          <DialogTitle>{t('alloggiati.editGuests.title')}</DialogTitle>
          <DialogDescription>{t('alloggiati.editGuests.description')}</DialogDescription>
        </DialogHeader>
        <StayGuestsEdit bookingId={bookingId} summary={summary} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** One guest of the stay in the foreground: the others are saved with it (the server takes the list as a whole) and show only when they need a correction. */
export interface GuestInFocus {
  /** From 1; past the guests on file it is a guest still to add. */
  position: number;
  heading: string;
  actions?: ReactNode;
}

interface StayGuestsEditProps {
  bookingId: string;
  summary: AlloggiatiGuestSummaryDto;
  onDone: () => void;
  focus?: GuestInFocus;
}

export function StayGuestsEdit({ bookingId, summary, onDone, focus }: StayGuestsEditProps) {
  const { t } = useTranslation();
  const withDocuments = summary.guests.some((g) => g.requiresDocument && g.documentNumberMasked);
  const numbers = useQuery({
    queryKey: ['alloggiati', 'document-numbers', bookingId],
    queryFn: () => alloggiatiApi.getDocumentNumbers(bookingId),
    enabled: withDocuments,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const numbersForbidden = numbers.isError && getHttpStatus(numbers.error) === 403;
  const saved = useCheckInWizardState(bookingId, true);
  const requiredGuestFields = saved.data?.requiredGuestFields;
  const statisticalFields = useMemo(() => requiredStatisticalFields(requiredGuestFields), [requiredGuestFields]);
  const swiss = useMemo(() => swissRulesOf(requiredGuestFields, summary.arrivalDate), [requiredGuestFields, summary.arrivalDate]);

  return (withDocuments && numbers.isLoading) || saved.isLoading ? (
      <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="stay-guests-edit-loading">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('alloggiati.editGuests.loadingDocuments')}
      </div>
    ) : saved.isError && !saved.data ? (
      <div className="space-y-2" data-testid="stay-guests-edit-load-error">
        <p className="text-sm text-destructive">
          {getProblemMessage(saved.error, t) ?? t('alloggiati.editGuests.guestsLoadFailed')}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void saved.refetch()}>
          {t('alloggiati.guestSummary.retry')}
        </Button>
      </div>
    ) : withDocuments && numbers.isError && !numbers.data && !numbersForbidden ? (
      <div className="space-y-2" data-testid="stay-guests-edit-load-error">
        <p className="text-sm text-destructive">
          {getProblemMessage(numbers.error, t) ?? t('alloggiati.editGuests.documentsLoadFailed')}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void numbers.refetch()}>
          {t('alloggiati.guestSummary.retry')}
        </Button>
      </div>
    ) : (
      <StayGuestsEditForm
        bookingId={bookingId}
        summary={summary}
        documentNumbers={numbers.data}
        savedGuests={saved.data?.guests}
        statisticalFields={statisticalFields}
        swiss={swiss}
        vehiclePlate={saved.data?.askVehiclePlate === true ? (saved.data.booking.vehiclePlate ?? '') : undefined}
        readsDocuments={saved.data?.capabilities?.documentReading === true}
        onDone={onDone}
        focus={focus}
      />
    );
}

interface StayGuestsEditFormProps {
  bookingId: string;
  summary: AlloggiatiGuestSummaryDto;
  documentNumbers: StayGuestDocumentNumberDto[] | undefined;
  savedGuests: CheckInWizardGuest[] | undefined;
  statisticalFields: readonly StatisticalGuestField[];
  swiss: SwissStayRules;
  vehiclePlate: string | undefined;
  readsDocuments: boolean;
  onDone: () => void;
  focus?: GuestInFocus;
}

function StayGuestsEditForm({ bookingId, summary, documentNumbers, savedGuests, statisticalFields, swiss, vehiclePlate, readsDocuments, onDone, focus }: StayGuestsEditFormProps) {
  const { t } = useTranslation();
  const replace = useReplaceStayGuests(bookingId);
  const [saveError, setSaveError] = useState<string | null>(null);

  const initial = useMemo<StayGuestsFormValues>(() => {
    const byPosition = new Map((documentNumbers ?? []).map((n) => [n.position, n.documentNumber]));
    const savedByPosition = new Map((savedGuests ?? []).filter((g) => g.saved).map((g) => [g.position, g]));
    const guests = summary.guests.map((row) => stayGuestValuesFromRow(row, byPosition.get(row.position), savedByPosition.get(row.position)));
    if (guests.length === 0) guests.push(stayGuestDefaults((focus?.position ?? 1) > 1 ? 'HeadOfFamily' : 'SingleGuest'));
    if (focus && focus.position > guests.length) guests.push(stayGuestDefaults(followerTypeOf(guests[0].type)));
    return vehiclePlate === undefined ? { guests } : { guests, vehiclePlate };
  }, [summary.guests, documentNumbers, savedGuests, vehiclePlate, focus]);
  const focused = focus ? Math.min(focus.position, initial.guests.length) - 1 : null;

  const schema = useMemo(() => createStayGuestsFormSchema(statisticalFields, swiss), [statisticalFields, swiss]);
  const form = useForm<StayGuestsFormValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const { control, getValues, setValue, setError, handleSubmit } = form;
  const { fields, append, remove } = useFieldArray({ control, name: 'guests' });
  const guests = useWatch({ control, name: 'guests' });
  const documentLevels = documentLevelsOf(guests ?? [], swiss);

  const source = useMemo<CodeTableSource>(
    () => ({
      scope: 'host',
      availableTables: ALL_TABLES.filter((table) => !summary.missingCodeTables.includes(table)),
      search: (list, query) => alloggiatiApi.searchCodes(list, query),
    }),
    [summary.missingCodeTables],
  );

  const changeLeaderType = (type: StayGuestType) => {
    const follower = followerTypeOf(type);
    getValues('guests').forEach((_, index) => {
      if (index > 0) setValue(`guests.${index}.type`, follower, { shouldDirty: true });
    });
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      await replace.mutateAsync(toGuestsSave(values, statisticalFields, swiss));
      onDone();
    } catch (error) {
      const serverErrors = getServerFieldErrorsByPath(error, t('checkin.validation.invalidValue'));
      let shown = 0;
      for (const [path, message] of Object.entries(serverErrors)) {
        const formPath = guestFormPathOf(path, values.guests.length);
        if (formPath) {
          setError(formPath, { type: 'server', message });
          shown += 1;
        }
      }
      setSaveError(shown > 0 ? t('checkin.fixHighlightedFields') : getProblemMessage(error, t) ?? t('alloggiati.editGuests.saveFailed'));
    }
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} className="@container space-y-4" data-testid="stay-guests-edit-form">
        {focus && focused !== null && (
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 grow break-words text-sm font-semibold">{focus.heading}</h3>
            {readsDocuments && <DocumentPhotoReader bookingId={bookingId} form={form} index={focused} inline />}
            {focus.actions}
          </div>
        )}
        {fields.map((field, index) => {
          const level = documentLevels[index] ?? null;
          if (focused !== null && index !== focused && !form.formState.errors.guests?.[index]) return null;
          const layout = index === focused ? 'plain' : 'card';
          return (
            <div key={field.id} className="space-y-3">
              <StayGuestPersonalFields
                index={index}
                layout={layout}
                arrivalDate={summary.arrivalDate}
                source={source}
                requiredFields={statisticalFields}
                swiss={swiss}
                onLeaderTypeChange={index === 0 ? changeLeaderType : undefined}
                onRemove={index > 0 && (focused === null || index < summary.guests.length) ? () => remove(index) : undefined}
              />
              {level !== null && <StayGuestDocumentFields index={index} source={source} level={level} layout={layout} />}
            </div>
          );
        })}
        {focused === null && fields.length < MAX_STAY_GUESTS && (
          <Button
            type="button"
            variant="outline"
            onClick={() => append(stayGuestDefaults(followerTypeOf(getValues('guests.0.type'))))}
            data-testid="stay-guests-add"
          >
            <UserPlus className="mr-2 h-4 w-4" />
            {t('checkin.addGuest')}
          </Button>
        )}
        {vehiclePlate !== undefined && <VehiclePlateField />}
        {saveError && (
          <p role="alert" className="text-sm text-destructive" data-testid="stay-guests-save-error">
            {saveError}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('alloggiati.editGuests.cancel')}
          </Button>
          <Button type="submit" disabled={replace.isPending} data-testid="stay-guests-save">
            {replace.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t(focus ? 'bookingWorkspace.guestSlots.save' : 'alloggiati.editGuests.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
