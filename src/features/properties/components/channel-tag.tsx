/** The channel as a short code and its name: the code alone is a picture, so only the name is read. */
export function ChannelTag({ name, code = name.slice(0, 2) }: { name: string; code?: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span aria-hidden="true" className="inline-grid h-5 min-w-[22px] shrink-0 place-items-center rounded-[4px] border border-[var(--stone-400)] bg-card px-1 text-[0.6875rem] font-bold leading-none">{code}</span>
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}
