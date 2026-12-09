import { Building2, CalendarHeart, Home } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import type { PropertyOption } from '../property-options';
import { ALL_HOMES, NO_HOME } from './property-scope';

interface PropertyScopePickerProps {
  legend: string;
  name: string;
  options: readonly PropertyOption[];
  value: string;
  onChange: (choice: string) => void;
  testIdPrefix: string;
  allowAll: boolean;
  allowNoHome?: boolean;
  minCardWidth?: number;
}

function Mosaic({ options }: { options: readonly PropertyOption[] }) {
  const covers = options.map((item) => item.photoUrl).filter((url): url is string => Boolean(url)).slice(0, 4);
  if (covers.length === 0) {
    return (
      <span className="grid h-24 w-full place-items-center bg-primary-soft text-primary-text">
        <Building2 className="size-8" />
      </span>
    );
  }
  return (
    <span className="grid h-24 w-full grid-cols-2 grid-rows-2 gap-px bg-border" data-testid="all-homes-mosaic">
      {covers.map((url, index) => (
        <img key={url} src={url} alt="" loading="lazy" className={covers.length === 1 || (covers.length === 3 && index === 0) ? 'row-span-2 size-full object-cover' : 'size-full object-cover'} />
      ))}
    </span>
  );
}

export function PropertyScopePicker({ legend, name, options, value, onChange, testIdPrefix, allowAll, allowNoHome = false, minCardWidth = 13 }: PropertyScopePickerProps) {
  const { t } = useTranslation();
  return (
    <ChoiceGroup legend={legend} minCardWidth={minCardWidth}>
      {allowNoHome ? (
        <ChoiceCard
          name={name}
          value={NO_HOME}
          checked={value === NO_HOME}
          onChange={() => onChange(NO_HOME)}
          title={t('marketingMedia.scope.noHomeTitle')}
          description={t('marketingMedia.scope.noHomeDescription')}
          media={
            <span className="grid h-24 w-full place-items-center bg-info-soft text-info-foreground" data-testid="no-home-icon">
              <CalendarHeart aria-hidden="true" className="size-8" />
            </span>
          }
          data-testid={`${testIdPrefix}-${NO_HOME}`}
        />
      ) : null}
      {allowAll ? (
        <ChoiceCard
          name={name}
          value={ALL_HOMES}
          checked={value === ALL_HOMES}
          onChange={() => onChange(ALL_HOMES)}
          title={t('marketingMedia.scope.allTitle')}
          description={t('marketingMedia.scope.allDescription', { count: options.length })}
          media={<Mosaic options={options} />}
          data-testid={`${testIdPrefix}-${ALL_HOMES}`}
        />
      ) : null}
      {options.map((item) => (
        <ChoiceCard
          key={item.id}
          name={name}
          value={item.id}
          checked={value === item.id}
          onChange={() => onChange(item.id)}
          title={item.name}
          media={
            item.photoUrl ? (
              <img src={item.photoUrl} alt="" loading="lazy" className="h-24 w-full object-cover" />
            ) : (
              <span className="grid h-24 w-full place-items-center bg-muted text-foreground/50">
                <Home className="size-8" />
              </span>
            )
          }
          data-testid={`${testIdPrefix}-${item.id}`}
        />
      ))}
    </ChoiceGroup>
  );
}
