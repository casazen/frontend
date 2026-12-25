import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useProperties } from '@/queries/use-properties';

export function HomeChoice({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const properties = useProperties();
  const homes = Array.isArray(properties.data) ? properties.data : [];
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{t('agents.builder.home')}</label>
      <Select id={id} wrapperClassName="mt-1.5" className="h-11" value={value} disabled={disabled || properties.isPending} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t(properties.isPending ? 'agents.loading' : 'agents.builder.chooseHome')}</option>
        {homes.map((home) => <option key={home.id} value={home.id}>{home.name}</option>)}
      </Select>
      {properties.isError ? (
        <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-danger-foreground">
          {t('agents.builder.homesError')}
          <Button type="button" variant="outline" size="sm" onClick={() => void properties.refetch()}>{t('agents.builder.retry')}</Button>
        </p>
      ) : null}
    </div>
  );
}
