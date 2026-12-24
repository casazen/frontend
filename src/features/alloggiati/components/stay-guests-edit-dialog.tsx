import { useState, type ReactNode } from 'react';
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
import { DocumentPhotoReader } from '@/features/checkin/wizard/document-photo-reader';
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
  const { loading, failure, readsDocuments, ...data } = useStayGuestsData(bookingId, summary);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="stay-guests-edit-loading">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('alloggiati.editGuests.loadingDocuments')}
      </div>
    );
  }
  if (failure) {
    return (
      <div className="space-y-2" data-testid="stay-guests-edit-load-error">
        <p className="text-sm text-destructive">{failure.error}</p>
        <Button type="button" variant="outline" size="sm" onClick={failure.retry}>
          {t('alloggiati.guestSummary.retry')}
        </Button>
      </div>
    );
  }
  return (
    <StayGuestsEditForm
      bookingId={bookingId}
      summary={summary}
      {...data}
      focusPosition={focus?.position}
      focus={focus}
      readsDocuments={readsDocuments}
      onDone={onDone}
    />
  );
}

interface StayGuestsEditFormProps extends StayGuestsFormOptions {
  readsDocuments: boolean;
  onDone: () => void;
  focus?: GuestInFocus;
}

function StayGuestsEditForm({ readsDocuments, onDone, focus, ...options }: StayGuestsEditFormProps) {
  const { t } = useTranslation();
  const guests = useStayGuestsForm(options);
  const { form, fields, focused } = guests;
  const [saveError, setSaveError] = useState<string | null>(null);

  const submit = async () => {
    setSaveError(null);
    const result = await guests.save();
    if (result.saved) onDone();
    else if (result.error) setSaveError(result.error);
  };

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="@container space-y-4"
        data-testid="stay-guests-edit-form"
      >
        {focus && focused !== null && (
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 grow break-words text-sm font-semibold">{focus.heading}</h3>
            {readsDocuments && <DocumentPhotoReader bookingId={options.bookingId} form={form} index={focused} inline />}
            {focus.actions}
          </div>
        )}
        {fields.map((field, index) =>
          focused !== null && index !== focused && !form.formState.errors.guests?.[index] ? null : (
            <StayGuestFormFields key={field.id} guests={guests} index={index} />
          ),
        )}
        {focused === null && fields.length < MAX_STAY_GUESTS && (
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
            {t(focus ? 'bookingWorkspace.guestSlots.save' : 'alloggiati.editGuests.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
