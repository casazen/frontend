import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { alloggiatiApi } from '@/api/alloggiati.api';
import type { CodeTableSource } from '@/features/checkin/components/code-table';
import {
  DOCUMENT_KINDS,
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
import { toGuestsSave } from '@/features/checkin/wizard/lib/checkin-wizard-model';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { getServerFieldErrorsByPath } from '@/lib/server-validation-errors';
import { useReplaceStayGuests } from '@/queries/use-alloggiati';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import type { CheckInWizardGuest } from '@/types/checkin-wizard.types';
import type { AlloggiatiGuestRowDto, AlloggiatiGuestSummaryDto, StayGuestDocumentNumberDto } from '@/types/alloggiati.types';
import type { AlloggiatiCodeTable, StayGuestType } from '@/types/public-checkin.types';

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

/** What the form of the guests needs besides their summary: the full document numbers (an audited read) and the fields only the check-in wizard holds. */
export function useStayGuestsData(bookingId: string, summary: AlloggiatiGuestSummaryDto | undefined, open = true) {
  const { t } = useTranslation();
  const withDocuments = summary?.guests.some((g) => g.requiresDocument && g.documentNumberMasked) ?? false;
  const numbers = useQuery({
    queryKey: ['alloggiati', 'document-numbers', bookingId],
    queryFn: () => alloggiatiApi.getDocumentNumbers(bookingId),
    enabled: open && withDocuments,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const saved = useCheckInWizardState(bookingId, open);
  const requiredGuestFields = saved.data?.requiredGuestFields;
  const arrivalDate = summary?.arrivalDate ?? '';
  const statisticalFields = useMemo(() => requiredStatisticalFields(requiredGuestFields), [requiredGuestFields]);
  const swiss = useMemo(() => swissRulesOf(requiredGuestFields, arrivalDate), [requiredGuestFields, arrivalDate]);

  const numbersForbidden = numbers.isError && getHttpStatus(numbers.error) === 403;
  const failure = saved.isError && !saved.data
    ? { error: getProblemMessage(saved.error, t) ?? t('alloggiati.editGuests.guestsLoadFailed'), retry: () => void saved.refetch() }
    : withDocuments && numbers.isError && !numbers.data && !numbersForbidden
      ? { error: getProblemMessage(numbers.error, t) ?? t('alloggiati.editGuests.documentsLoadFailed'), retry: () => void numbers.refetch() }
      : null;

  return {
    loading: (withDocuments && numbers.isLoading) || saved.isLoading,
    failure,
    documentNumbers: numbers.data,
    savedGuests: saved.data?.guests,
    statisticalFields,
    swiss,
    vehiclePlate: saved.data?.askVehiclePlate === true ? (saved.data.booking.vehiclePlate ?? '') : undefined,
    readsDocuments: saved.data?.capabilities?.documentReading === true,
  };
}

export interface StayGuestsFormOptions {
  bookingId: string;
  summary: AlloggiatiGuestSummaryDto;
  documentNumbers: StayGuestDocumentNumberDto[] | undefined;
  savedGuests: CheckInWizardGuest[] | undefined;
  statisticalFields: readonly StatisticalGuestField[];
  swiss: SwissStayRules;
  vehiclePlate: string | undefined;
  /** From 1, the guest in the foreground; past the guests on file it is a guest still to add. */
  focusPosition?: number;
}

export type StayGuestsSaveResult = { saved: true } | { saved: false; error: string };

export function useStayGuestsForm({ bookingId, summary, documentNumbers, savedGuests, statisticalFields, swiss, vehiclePlate, focusPosition }: StayGuestsFormOptions) {
  const { t } = useTranslation();
  const replace = useReplaceStayGuests(bookingId);

  const initial = useMemo<StayGuestsFormValues>(() => {
    const byPosition = new Map((documentNumbers ?? []).map((n) => [n.position, n.documentNumber]));
    const savedByPosition = new Map((savedGuests ?? []).filter((g) => g.saved).map((g) => [g.position, g]));
    const guests = summary.guests.map((row) => stayGuestValuesFromRow(row, byPosition.get(row.position), savedByPosition.get(row.position)));
    if (guests.length === 0) guests.push(stayGuestDefaults((focusPosition ?? 1) > 1 ? 'HeadOfFamily' : 'SingleGuest'));
    if (focusPosition && focusPosition > guests.length) guests.push(stayGuestDefaults(followerTypeOf(guests[0].type)));
    return vehiclePlate === undefined ? { guests } : { guests, vehiclePlate };
  }, [summary.guests, documentNumbers, savedGuests, vehiclePlate, focusPosition]);
  const focused = focusPosition ? Math.min(focusPosition, initial.guests.length) - 1 : null;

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

  const save = async (): Promise<StayGuestsSaveResult> => {
    let result: StayGuestsSaveResult = { saved: false, error: t('checkin.fixHighlightedFields') };
    await handleSubmit(async (values) => {
      try {
        await replace.mutateAsync(toGuestsSave(values, statisticalFields, swiss));
        result = { saved: true };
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
        result = { saved: false, error: shown > 0 ? t('checkin.fixHighlightedFields') : getProblemMessage(error, t) ?? t('alloggiati.editGuests.saveFailed') };
      }
    })();
    return result;
  };

  return {
    form, fields, source, documentLevels, statisticalFields, swiss, changeLeaderType, save, focused,
    onFile: summary.guests.length,
    arrivalDate: summary.arrivalDate,
    asksPlate: vehiclePlate !== undefined,
    saving: replace.isPending,
    addGuest: () => append(stayGuestDefaults(followerTypeOf(getValues('guests.0.type')))),
    removeGuest: remove,
  };
}

export type StayGuestsFormState = ReturnType<typeof useStayGuestsForm>;
