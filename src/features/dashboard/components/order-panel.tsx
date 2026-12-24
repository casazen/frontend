import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { FIXED_LEVELS, levelOrder, type WorkLevel } from '../lib/card-model';

interface OrderPanelProps {
  open: boolean;
  order: readonly WorkLevel[];
  phone: boolean;
  failed?: boolean;
  onChange: (order: WorkLevel[] | undefined) => void;
  onClose: () => void;
}

export function OrderPanel({ open, order, phone, failed = false, onChange, onClose }: OrderPanelProps) {
  const { t } = useTranslation();
  const [moved, setMoved] = useState('');
  const move = (index: number, by: -1 | 1) => {
    const next = [...order];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
    setMoved(t('todayCards.order.moved', { name: t(`todayCards.order.level.${order[index]}.name`), position: index + by + 1 }));
  };
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent side={phone ? 'bottom' : 'right'} aria-describedby={undefined} data-testid="work-order"
        className={cn('gap-0 overflow-y-auto', phone ? 'max-h-[92dvh]' : 'w-full max-w-md sm:max-w-md')}>
        <div className={cn('space-y-1 px-5 pb-4 pr-14', phone ? 'pt-1' : 'pt-5')}>
          <SheetTitle className="text-xl font-semibold tracking-tight">{t('todayCards.order.title')}</SheetTitle>
          <p className="text-sm text-muted-foreground">{t('todayCards.order.intro')}</p>
        </div>
        <ol className="space-y-2 px-5">
          {order.map((level, index) => {
            const name = t(`todayCards.order.level.${level}.name`);
            const fixed = index < FIXED_LEVELS;
            return (
              <li key={level} data-testid={`work-order-${level}`} className={cn('flex min-h-16 items-center gap-3 rounded-lg border p-3', fixed ? 'bg-muted/50' : 'bg-card')}>
                <span aria-hidden="true" className="w-4 text-center font-semibold text-muted-foreground">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-tight">{name}</p>
                  <p className="text-sm leading-snug text-muted-foreground">{t(`todayCards.order.level.${level}.what`)}</p>
                </div>
                {fixed ? <span className="shrink-0 text-xs text-muted-foreground">{t('todayCards.order.fixed')}</span> : (
                  <>
                    <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" disabled={index === FIXED_LEVELS} aria-label={t('todayCards.order.up', { name })} onClick={() => move(index, -1)}>
                      <ArrowUp aria-hidden="true" className="size-4" />
                    </Button>
                    <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" disabled={index === order.length - 1} aria-label={t('todayCards.order.down', { name })} onClick={() => move(index, 1)}>
                      <ArrowDown aria-hidden="true" className="size-4" />
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ol>
        <p role="status" className="sr-only">{moved}</p>
        <div className="space-y-3 px-5 py-4">
          {failed ? <Alert variant="danger">{t('automationMore.order.failed')}</Alert> : null}
          <p className="text-sm text-muted-foreground">{t('automationMore.order.everywhere')}</p>
          <Button type="button" variant="outline" className="min-h-11" disabled={order.join() === levelOrder(undefined).join()} onClick={() => { onChange(undefined); setMoved(''); }}>
            <RotateCcw aria-hidden="true" className="size-4" />{t('todayCards.order.reset')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
