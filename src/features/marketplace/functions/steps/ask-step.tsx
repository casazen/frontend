import { useTranslation } from 'react-i18next';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { CopyText } from '../../components/copy-text';
import type { LicensedContext } from '../licensed-request-model';
import { FunctionCost, FunctionFacts } from './function-facts';

interface AskStepProps {
  context: LicensedContext;
}

export function AskStep({ context }: AskStepProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const name = context.entry?.name ?? t('marketplace.licensed.thisFunction');

  return (
    <div className="flex flex-col gap-3.5" data-testid="licensed-ask-step">
      {context.entry ? isPhone ? <FunctionCost entry={context.entry} /> : <FunctionFacts entry={context.entry} /> : null}
      <p className="text-[13px] max-md:hidden">{t('marketplace.licensed.ask.explain')}</p>
      <CopyText text={t('marketplace.licensed.ask.text', { name })} label={t('marketplace.licensed.ask.textLabel')} testId="licensed" />
      <p className="text-xs text-muted-foreground">{t('marketplace.licensed.ask.after')}</p>
    </div>
  );
}
