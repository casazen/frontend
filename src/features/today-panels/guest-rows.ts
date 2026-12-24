import type { AlloggiatiGuestRowDto } from '@/types/alloggiati.types';

export function isGuestComplete(row: AlloggiatiGuestRowDto): boolean {
  return row.stayGuestId !== null && row.missingFields.length === 0 && row.codesToComplete.length === 0 && row.compositionIssue === null;
}

export function guestNameOf(row: Pick<AlloggiatiGuestRowDto, 'firstName' | 'lastName'>): string {
  return [row.firstName, row.lastName].filter(Boolean).join(' ');
}
