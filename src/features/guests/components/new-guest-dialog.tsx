import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { guestsApi } from '@/api/guests.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import type { CreateGuestDto } from '@/types';

interface NewGuestForm {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  city: string;
  country: string;
}

const EMPTY: NewGuestForm = { firstName: '', lastName: '', email: '', phoneNumber: '', city: '', country: '' };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requestOf(form: NewGuestForm): CreateGuestDto {
  const optional = (value: string) => value.trim() || undefined;
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim(),
    phoneNumber: optional(form.phoneNumber),
    city: optional(form.city),
    country: optional(form.country),
  };
}

/**
 * «Nuovo ospite» of the guest list: the contact data of a guest who has no booking yet (`POST api/guests`). The data the Alloggiati
 * registration needs (birth, document) are never asked here: they come from the check-in of a booking.
 */
export function NewGuestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<NewGuestForm>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const create = useMutation({
    mutationFn: (data: CreateGuestDto) => guestsApi.create(data),
    onSuccess: (guest) => {
      void queryClient.invalidateQueries({ queryKey: ['guests'] });
      void queryClient.invalidateQueries({ queryKey: ['crm'] });
      toast.success(t('guests.newGuest.created'));
      close(false);
      void navigate(`/app/short-rent/guests/${encodeURIComponent(guest.id)}`);
    },
  });

  const close = (next: boolean) => {
    if (!next) {
      setForm(EMPTY);
      setSubmitted(false);
      create.reset();
    }
    onOpenChange(next);
  };

  const set = (key: keyof NewGuestForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const required = (value: string) => (submitted && !value.trim() ? t('guests.newGuest.required') : undefined);
  const emailError = required(form.email) ?? (submitted && !EMAIL_PATTERN.test(form.email.trim()) ? t('guests.newGuest.invalidEmail') : undefined);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!form.firstName.trim() || !form.lastName.trim() || !EMAIL_PATTERN.test(form.email.trim())) return;
    create.mutate(requestOf(form));
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent data-testid="new-guest-dialog">
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('guests.newGuest.title')}</DialogTitle>
            <DialogDescription>{t('guests.newGuest.description')}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('guests.newGuest.firstName')} error={required(form.firstName)}>
              <Input value={form.firstName} maxLength={100} autoComplete="off" onChange={(event) => set('firstName', event.target.value)} data-testid="new-guest-first-name" />
            </Field>
            <Field label={t('guests.newGuest.lastName')} error={required(form.lastName)}>
              <Input value={form.lastName} maxLength={100} autoComplete="off" onChange={(event) => set('lastName', event.target.value)} data-testid="new-guest-last-name" />
            </Field>
            <Field label={t('guests.email')} error={emailError} className="sm:col-span-2">
              <Input type="email" value={form.email} maxLength={255} autoComplete="off" onChange={(event) => set('email', event.target.value)} data-testid="new-guest-email" />
            </Field>
            <Field label={t('guests.phone')} optional>
              <Input type="tel" value={form.phoneNumber} maxLength={20} autoComplete="off" onChange={(event) => set('phoneNumber', event.target.value)} />
            </Field>
            <Field label={t('guests.city')} optional>
              <Input value={form.city} maxLength={50} autoComplete="off" onChange={(event) => set('city', event.target.value)} />
            </Field>
            <Field label={t('guests.country')} optional className="sm:col-span-2">
              <Input value={form.country} maxLength={100} autoComplete="off" onChange={(event) => set('country', event.target.value)} />
            </Field>
          </div>
          {create.isError ? <Alert variant="danger">{getProblemMessage(create.error, t) ?? t('guests.newGuest.failed')}</Alert> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={create.isPending} data-testid="new-guest-save">{t('guests.newGuest.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
