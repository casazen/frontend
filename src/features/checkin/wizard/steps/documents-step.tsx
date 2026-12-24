import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DocumentPhotoReader } from '@/features/checkin/wizard/document-photo-reader';
import { StayGuestDocumentFields, StayGuestResidenceFields, VehiclePlateField } from '@/features/checkin/components/stay-guest-fields';
import type { CodeTableSource } from '@/features/checkin/components/code-table';
import { documentLevelsOf } from '@/features/checkin/schemas/checkin.schema';
import { cn } from '@/lib/utils';
import type { CheckInWizardState } from '@/types/checkin-wizard.types';
import { swissRulesOfState, type CheckInWizardValues } from '../lib/checkin-wizard-model';
import { useFocusFromAddress } from '../lib/use-focus-from-address';

interface DocumentsStepProps {
  bookingId: string;
  form: UseFormReturn<CheckInWizardValues>;
  state: CheckInWizardState;
  source: CodeTableSource;
}

/**
 * The documents step: for each guest who needs a document (the single guest, the head of family or group and, in Switzerland, every other guest the
 * police file notifies, who gives the type and the number) the photo, when the reading is open, and the manual fields, which are always there and are
 * the only way while the reading is closed. The residence of every guest and the plate of the car are asked here too, never on the guests step.
 */
export function DocumentsStep({ bookingId, form, state, source }: DocumentsStepProps) {
  const { t } = useTranslation();
  useFocusFromAddress();
  const guests = useWatch({ control: form.control, name: 'guests' });
  const swiss = swissRulesOfState(state);
  const levels = documentLevelsOf(guests, swiss);
  const nameOf = (index: number) =>
    `${guests[index]?.firstName ?? ''} ${guests[index]?.lastName ?? ''}`.trim() || t('checkin.guestHeading', { index: index + 1 });
  const several = guests.length > 1;
  // Who has a document comes first, with the residence under it; the others are asked only the residence.
  const order = guests.map((_, index) => index).sort((a, b) => Number(levels[a] === null) - Number(levels[b] === null) || a - b);

  return (
    <div className="@container space-y-5" data-testid="checkin-wizard-documents">
      {levels.every((level) => level === null) && (
        <p className="text-sm text-muted-foreground" data-testid="checkin-wizard-no-documents">
          {t('checkin.wizard.documents.none')}
        </p>
      )}
      {order.map((index, place) => {
        const level = levels[index] ?? null;
        return (
          <div key={index} className={cn('space-y-4', place > 0 && 'border-t border-border pt-4')}>
            {level !== null && (
              <>
                {several && <h3 className="text-sm font-semibold">{t('checkin.documentOf', { name: nameOf(index) })}</h3>}
                {state.capabilities.documentReading && <DocumentPhotoReader bookingId={bookingId} form={form} index={index} />}
                <StayGuestDocumentFields
                  index={index}
                  source={source}
                  level={level}
                  reuseDocument
                  layout="plain"
                  invalidStoredNumberMessage={state.issues.some((issue) => issue.position === index && issue.code === 'document_number_invalid')
                    ? t('checkin.wizard.documents.invalidOnFile')
                    : undefined}
                />
              </>
            )}
            <StayGuestResidenceFields
              index={index}
              source={source}
              swiss={swiss}
              title={several ? t('checkin.wizard.documents.residenceOf', { name: nameOf(index) }) : t('checkin.wizard.documents.residence')}
            />
          </div>
        );
      })}
      {state.askVehiclePlate === true && (
        <div className="border-t border-border pt-4">
          <VehiclePlateField />
        </div>
      )}
    </div>
  );
}
