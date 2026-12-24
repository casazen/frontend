import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSaveOwnerIssuerProfile } from '@/queries/use-owner-issuer-profile';
import type { OwnerIssuerProfile } from '@/types';
import { followedForm, formOf, isChanged, refusedFieldsOf, requestOf, type OwnerIssuerField, type OwnerIssuerForm } from './owner-issuer-model';

/** What is typed of a profile. It follows what is saved elsewhere meanwhile, and keeps next to its field what the server refuses. */
export function useOwnerIssuerForm(ownerId: string, profile: OwnerIssuerProfile) {
  const { t } = useTranslation();
  const save = useSaveOwnerIssuerProfile(ownerId);
  const stored = formOf(profile);
  const [form, setForm] = useState<OwnerIssuerForm>(stored);
  const [base, setBase] = useState<OwnerIssuerForm>(stored);
  if (isChanged(stored, base)) {
    setBase(stored);
    setForm(followedForm(form, base, stored));
  }
  const [refused, setRefused] = useState<readonly OwnerIssuerField[]>([]);

  const set = (patch: Partial<OwnerIssuerForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    const touched = Object.keys(patch) as OwnerIssuerField[];
    setRefused((current) => (current.some((field) => touched.includes(field)) ? current.filter((field) => !touched.includes(field)) : current));
  };

  const send = async () => {
    setRefused([]);
    try {
      const saved = await save.mutateAsync(requestOf(form));
      setForm(formOf(saved));
      return saved;
    } catch (error) {
      setRefused(refusedFieldsOf(error));
      throw error;
    }
  };

  const errorOf = (field: OwnerIssuerField) => (refused.includes(field) ? t('ownerIssuer.refused') : undefined);
  return { form, set, send, errorOf, changed: isChanged(form, stored), isPending: save.isPending };
}
