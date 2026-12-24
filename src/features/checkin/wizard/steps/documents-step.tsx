import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DocumentPhotoReader } from '@/features/checkin/wizard/document-photo-reader';
import { StayGuestDocumentFields } from '@/features/checkin/components/stay-guest-fields';
import type { CodeTableSource } from '@/features/checkin/components/code-table';
import { documentLevelsOf } from '@/features/checkin/schemas/checkin.schema';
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
 * the only way while the reading is closed.
 */
export function DocumentsStep({ bookingId, form, state, source }: DocumentsStepProps) {
  const { t } = useTranslation();
  useFocusFromAddress();
  const guests = useWatch({ control: form.control, name: 'guests' });
  const swiss = swissRulesOfState(state);
  const levels = documentLevelsOf(guests, swiss);
  const leaders = levels.flatMap((level, index) => (level === null ? [] : [{ index, level }]));

  if (leaders.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="checkin-wizard-no-documents">
        {t('checkin.wizard.documents.none')}
      </p>
    );
  }

  return (
    <div className="@container space-y-5" data-testid="checkin-wizard-documents">
      {leaders.map(({ index, level }) => (
        <div key={index} className="space-y-4">
          {leaders.length > 1 && (
            <h3 className="border-t border-border pt-4 text-sm font-semibold">
              {t('checkin.documentOf', { name: `${guests[index]?.firstName ?? ''} ${guests[index]?.lastName ?? ''}`.trim() || t('checkin.guestHeading', { index: index + 1 }) })}
            </h3>
          )}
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
        </div>
      ))}
    </div>
  );
}
