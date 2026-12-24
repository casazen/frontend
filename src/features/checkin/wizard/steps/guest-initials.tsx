export function GuestInitials({ name }: { name: string }) {
  const words = name.split(/\s+/).filter(Boolean);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : undefined].map((word) => word?.[0] ?? '').join('').toUpperCase();
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[color:var(--color-primary-soft)] text-xs font-bold text-primary-text">{initials}</span>
  );
}
