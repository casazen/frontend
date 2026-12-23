import { useState } from 'react';
import { FormProvider } from 'react-hook-form';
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
import { MAX_STAY_GUESTS } from '@/features/checkin/schemas/checkin.schema';
import type { AlloggiatiGuestSummaryDto } from '@/types/alloggiati.types';
import { useStayGuestsData, useStayGuestsForm, type StayGuestsFormOptions } from '../use-stay-guests-form';
import { StayGuestFormFields, StayPlateField } from './stay-guest-form-fields';

interface StayGuestsEditDialogProps {
  bookingId: string;
  summary: AlloggiatiGuestSummaryDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StayGuestsEditDialog({ bookingId, summary, open, onOpenChange }: StayGuestsEditDialogProps) {
  const { t } = useTranslation();
  const { loading, failure, ...data } = useStayGuestsData(bookingId, summary, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" data-testid="stay-guests-edit-dialog">
        <DialogHeader>
          <DialogTitle>{t('alloggiati.editGuests.title')}</DialogTitle>
          <DialogDescription>{t('alloggiati.editGuests.description')}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="stay-guests-edit-loading">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('alloggiati.editGuests.loadingDocuments')}
          </div>
        ) : failure ? (
          <div className="space-y-2" data-testid="stay-guests-edit-load-error">
            <p className="text-sm text-destructive">{failure.error}</p>
            <Button type="button" variant="outline" size="sm" onClick={failure.retry}>
              {t('alloggiati.guestSummary.retry')}
            </Button>
          </div>
        ) : (
          <StayGuestsEditForm bookingId={bookingId} summary={summary} {...data} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function StayGuestsEditForm({ onDone, ...options }: StayGuestsFormOptions & { onDone: () => void }) {
  const { t } = useTranslation();
  const guests = useStayGuestsForm(options);
  const [saveError, setSaveError] = useState<string | null>(null);

  const submit = async () => {
    setSaveError(null);
    const result = await guests.save();
    if (result.saved) onDone();
    else if (result.error) setSaveError(result.error);
  };

  return (
    <FormProvider {...guests.form}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void submit();
        }}
        className="space-y-4"
        data-testid="stay-guests-edit-form"
      >
        {guests.fields.map((field, index) => <StayGuestFormFields key={field.id} guests={guests} index={index} />)}
        {guests.fields.length < MAX_STAY_GUESTS && (
          <Button type="button" variant="outline" onClick={guests.addGuest} data-testid="stay-guests-add">
            <UserPlus className="mr-2 h-4 w-4" />
            {t('checkin.addGuest')}
          </Button>
        )}
        <StayPlateField guests={guests} />
        {saveError && (
          <p role="alert" className="text-sm text-destructive" data-testid="stay-guests-save-error">
            {saveError}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('alloggiati.editGuests.cancel')}
          </Button>
          <Button type="submit" disabled={guests.saving} data-testid="stay-guests-save">
            {guests.saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('alloggiati.editGuests.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
