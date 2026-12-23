import { Trans } from 'react-i18next';

export function ApeIdentificationText({ code, energyClass }: { code?: string | null; energyClass?: string | null }) {
  return <Trans i18nKey="property.ape.identification" values={{ code, energyClass }} components={{ mono: <span className="break-all font-mono" />, wide: <span className="max-md:hidden" /> }} />;
}
