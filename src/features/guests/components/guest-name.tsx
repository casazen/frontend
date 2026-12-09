import { Monogram } from '@/components/shared/monogram';
import type { GuestSummary } from '@/types';

export function GuestName({ guest }: { guest: GuestSummary }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Monogram name={`${guest.firstName ?? ''} ${guest.lastName ?? ''}`} className="size-9 rounded-full text-xs" />
      <span className="min-w-0 break-words font-semibold">{guest.firstName} {guest.lastName}</span>
    </span>
  );
}
