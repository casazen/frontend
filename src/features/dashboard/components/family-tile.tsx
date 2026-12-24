import { Coins, HeartHandshake, House, Landmark, MessageSquare, Store, UserRound, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkFamily } from '../lib/card-model';

const FAMILIES: Readonly<Record<WorkFamily, { icon: LucideIcon; tone: string }>> = {
  guests: { icon: UserRound, tone: 'bg-[#fdf0d8] text-[#8a4b05]' },
  law: { icon: Landmark, tone: 'bg-[#e4edfd] text-[#1f4fa8]' },
  messages: { icon: MessageSquare, tone: 'bg-[#fce8ee] text-[#9b2c4e]' },
  homes: { icon: House, tone: 'bg-[#dceff2] text-[#1c5f6e]' },
  money: { icon: Coins, tone: 'bg-[#dff3e6] text-[#166534]' },
  listings: { icon: Store, tone: 'bg-[#ffeadf] text-[#9a3412]' },
  owners: { icon: HeartHandshake, tone: 'bg-[#efe9dc] text-[#66501c]' },
};

export function FamilyTile({ family }: { family: WorkFamily }) {
  const { icon: Icon, tone } = FAMILIES[family];
  return <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md', tone)}><Icon className="size-4.5" /></span>;
}
