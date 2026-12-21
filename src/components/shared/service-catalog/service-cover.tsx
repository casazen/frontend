import { useState } from 'react';
import { isDisplayableMediaUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';

const subjects = [
  [/asciugaman|towel|bath linen|set.*lenzuol/, 'towels'],
  [/stiratur|lavagg|laundry|lavander|pressing|repassage/, 'laundry'],
  [/linen|biancher|lenzuol|bed|checkout|check-out|pulizi|clean/, 'bedroom'],
  [/food|breakfast|colazion|picnic|gastronom|chef|catering|meal|dinner|pranzo|cena/, 'breakfast'],
  [/transfer|driver|autista|taxi|transport|trasport|airport/, 'transfer'],
  [/kayak|tour|outdoor|excursion|escursion|esperienz|sport|bike|rental/, 'kayak'],
] as const;

function defaultServiceCover(name: string, category?: string) {
  const subject = [name, category ?? ''].map(text => text.toLowerCase())
    .map(text => subjects.find(([pattern]) => pattern.test(text))?.[1]).find(Boolean);
  return `/service-covers/${subject ?? 'bedroom'}.jpg`;
}

export function ServiceCover({ name, category, photo, className }: {
  name: string; category?: string; photo?: string | null; className?: string;
}) {
  const [failed, setFailed] = useState<string>();
  const fallback = defaultServiceCover(name, category);
  const src = isDisplayableMediaUrl(photo) && photo !== failed ? photo : fallback;
  return <img data-service-photo={src !== fallback || undefined} src={src} alt="" loading="lazy" decoding="async"
    onError={src === fallback ? undefined : () => setFailed(src)}
    className={cn('aspect-[1.74] w-full object-cover', className)} />;
}
