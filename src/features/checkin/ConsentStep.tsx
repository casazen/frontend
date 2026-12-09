import { useTranslation } from 'react-i18next';
import { orgDocumentPath } from '@/lib/org-document-paths';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { ConsentForm, EmailConsentForm, SoftOptInForm } from './components/ConsentForm';

interface ConsentStepProps {
  privacyRead: boolean;
  onPrivacyRead: (checked: boolean) => void;
  privacyNoticeVersion?: string;
  privacyNoticeOrgSlug?: string;
  marketingConsentVersion?: string;
  softOptInNoticeVersion?: string;
  /** The stay is in Switzerland: the guests are registered under the law of the canton, not reported to the Questura through Alloggiati Web. */
  swissStay?: boolean;
}

export function ConsentStep({
  privacyRead,
  onPrivacyRead,
  privacyNoticeVersion,
  privacyNoticeOrgSlug,
  marketingConsentVersion,
  softOptInNoticeVersion,
  swissStay = false,
}: ConsentStepProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const stayTied = isFeatureEnabled(flags, 'checkInSoftOptIn');
  const noticeVersion = stayTied ? softOptInNoticeVersion : undefined;

  return (
    <div className="space-y-4">
      <section
        className="space-y-2 border-t pt-4 text-sm"
        aria-labelledby="checkin-privacy-notice-title"
        data-testid="checkin-privacy-notice"
      >
        <h2 id="checkin-privacy-notice-title" className="font-medium">
          {t(swissStay ? 'checkin.privacyNotice.swiss.title' : 'checkin.privacyNotice.title')}
        </h2>
        <p data-testid="checkin-privacy-legal-obligation">
          {t(swissStay ? 'checkin.privacyNotice.swiss.legalObligation' : 'checkin.privacyNotice.legalObligation')}
        </p>
        <p className="text-muted-foreground">{t('checkin.privacyNotice.body')}</p>
        {privacyNoticeOrgSlug && (
          <a href={orgDocumentPath(privacyNoticeOrgSlug, 'privacy')} target="_blank" rel="noopener noreferrer" className="block underline">
            {t('checkin.privacyOpen')}
          </a>
        )}
        {privacyNoticeVersion && (
          <p className="text-xs text-muted-foreground">
            {t('checkin.privacyNotice.version', { version: privacyNoticeVersion })}
          </p>
        )}
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-base" htmlFor="privacy-read">
          <input id="privacy-read" className="size-5 shrink-0 accent-primary" type="checkbox" checked={privacyRead} onChange={event => onPrivacyRead(event.target.checked)} />
          {t('checkin.privacyRead')}
        </label>
      </section>

      {noticeVersion && (
        <section
          className="space-y-4 border-t pt-4"
          aria-labelledby="checkin-soft-opt-in-title"
          data-testid="checkin-soft-opt-in"
        >
          <h2 id="checkin-soft-opt-in-title" className="font-medium text-sm">{t('checkin.softOptIn.title')}</h2>
          <SoftOptInForm noticeVersion={noticeVersion} />
        </section>
      )}

      {marketingConsentVersion && (
        <section
          className="space-y-4 border-t pt-4"
          aria-labelledby="checkin-marketing-consent-title"
          data-testid="checkin-marketing-consent"
        >
          <div className="space-y-1">
            <h2 id="checkin-marketing-consent-title" className="font-medium text-sm">
              {t(noticeVersion ? 'checkin.consent.otherGuestsTitle' : 'checkin.consent.title')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('checkin.marketingConsentVersion', { version: marketingConsentVersion })}
            </p>
          </div>
          {stayTied ? <EmailConsentForm forOtherGuests={Boolean(noticeVersion)} /> : <ConsentForm />}
        </section>
      )}
    </div>
  );
}
