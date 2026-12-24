import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

type Where = 'all' | 'this' | 'choose';

interface WhereChoiceProps {
  of: 'homes' | 'owners';
  items: readonly { id: string; name: string }[];
  /** The home of the card, offered by its name. */
  hereId?: string;
  chosen: readonly string[];
  /** `complete` is false while the person said «I choose» and chose nothing: saved like that it would mean everything. */
  onChange: (ids: string[], complete: boolean) => void;
}

export function WhereChoice({ of, items, hereId, chosen, onChange }: WhereChoiceProps) {
  const { t } = useTranslation();
  const id = useId();
  const here = items.find((item) => item.id === hereId);
  const [where, setWhere] = useState<Where>(chosen.length === 0 ? 'all' : here && chosen.length === 1 && chosen[0] === here.id ? 'this' : 'choose');
  const pick = (next: Where) => {
    setWhere(next);
    onChange(next === 'this' && here ? [here.id] : [], next !== 'choose');
  };
  const toggle = (item: string, on: boolean) => {
    const ids = on ? [...chosen, item] : chosen.filter((other) => other !== item);
    onChange(ids, ids.length > 0);
  };
  return (
    <div className="space-y-2">
      <Select aria-label={t('automation.flow.where')} value={where} data-testid="automation-where" onChange={(event) => pick(event.target.value as Where)}>
        <option value="all">{t(`automationMore.where.${of}.all`)}</option>
        {here ? <option value="this">{t('automationMore.where.only', { name: here.name })}</option> : null}
        <option value="choose">{t(`automationMore.where.${of}.choose`)}</option>
      </Select>
      {where === 'choose' ? (
        <fieldset className="max-h-56 overflow-y-auto rounded-md border p-2" data-testid="automation-picks">
          <legend className="sr-only">{t(`automationMore.where.${of}.choose`)}</legend>
          {items.map((item) => (
            <div key={item.id} className="flex min-h-11 items-center gap-2.5 px-1">
              <Checkbox id={`${id}-${item.id}`} checked={chosen.includes(item.id)} onCheckedChange={(checked) => toggle(item.id, checked === true)} />
              <Label htmlFor={`${id}-${item.id}`} className="min-w-0 flex-1 font-normal wrap-anywhere">{item.name}</Label>
            </div>
          ))}
        </fieldset>
      ) : null}
      {where === 'choose' && chosen.length === 0 ? <p className="text-sm font-normal text-muted-foreground">{t(`automationMore.where.${of}.none`)}</p> : null}
    </div>
  );
}
