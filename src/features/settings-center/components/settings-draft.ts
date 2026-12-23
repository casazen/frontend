import { useState } from 'react';

/** What a settings page holds before «Salva»: the draft, which of its fields differ from the saved ones, and the way back. */
export function useSettingsDraft<T extends Record<string, string | boolean>>(saved: T, labels: Record<keyof T, string>) {
  const [draft, setDraft] = useState(saved);
  const changed = (Object.keys(saved) as (keyof T)[]).filter((key) => draft[key] !== saved[key]);
  return {
    draft,
    set: (patch: Partial<T>) => setDraft((current) => ({ ...current, ...patch })),
    changes: changed.map((key) => labels[key]),
    reset: () => setDraft(saved),
  };
}

export function numberOf(text: string): number | null {
  const trimmed = text.trim();
  return /^\d{1,6}([.,]\d{1,2})?$/.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}

export function numberText(value: number | null | undefined, language: string): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return language.startsWith('en') ? text : text.replace('.', ',');
}

export function isNumberBetween(text: string, min: number, max: number, integer = false): boolean {
  if (text.trim() === '') return true;
  const value = numberOf(text);
  return value !== null && value >= min && value <= max && (!integer || Number.isInteger(value));
}
