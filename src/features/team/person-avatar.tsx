import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { monogramTone } from '@/lib/monogram';
import { cn, getInitials } from '@/lib/utils';

export function PersonAvatar({ name }: { name: string }) {
  return (
    <Avatar className="size-9">
      <AvatarFallback aria-hidden="true" className={cn('text-xs font-semibold', monogramTone(name))}>
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
