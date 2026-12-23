import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { copySiteAddress } from '../domain/copy-site-address';
import type { OrgBookingSite } from '../domain/use-org-domain';

/** What the address in the box is when it is not the one of the site, so that the host reads it before copying. Nothing when it is the site's own. */
function SiteAddressNote({ status }: { status: OrgBookingSite['status'] }) {
  const { t } = useTranslation();
  if (status === 'ready') return null;

  const text =
    status === 'loading'
      ? t('directBooking.bookingLink.siteLoading')
      : status === 'failed'
        ? t('directBooking.siteAddress.failed')
        : t('directBooking.siteAddress.restricted');
  return (
    <p className="text-xs text-muted-foreground" role="status" data-testid="vetrina-url-status" data-status={status}>
      {text}
    </p>
  );
}

interface VetrinaUrlCopyProps {
  url: string;
  status: OrgBookingSite['status'];
}

export function VetrinaUrlCopy({ url, status }: VetrinaUrlCopyProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!(await copySiteAddress(url, status, t))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-w-0 space-y-1.5" data-testid="vetrina-url-copy">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          readOnly
          value={url}
          aria-label={t('directBooking.publicUrlTitle')}
          onFocus={(event) => event.currentTarget.select()}
          className="h-11 min-w-0 flex-1 font-mono text-[13px] max-sm:basis-full md:text-[13px]"
          data-testid="vetrina-public-url"
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleCopy}
          disabled={status === 'loading'}
          className="max-sm:flex-1"
          data-testid="vetrina-url-copy-button"
        >
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? (
            t('directBooking.copied')
          ) : (
            <>
              <span className="sm:hidden">{t('directBooking.copyAddressPhone')}</span>
              <span className="max-sm:hidden">{t('directBooking.copyAddress')}</span>
            </>
          )}
        </Button>
        <Button asChild variant="outline">
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={t('directBooking.openSite')} data-testid="vetrina-open-site">
            <ExternalLink className="size-4" aria-hidden />
            {t('directBooking.openAddress')}
          </a>
        </Button>
      </div>
      <SiteAddressNote status={status} />
    </div>
  );
}
