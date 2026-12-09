import { useTranslation } from 'react-i18next';

// Facebook signs in with whatever account the browser already holds, often a personal one, so the host is told how to switch before leaving.
export function FacebookAccountNote() {
  const { t } = useTranslation();
  return (
    <p className="text-xs text-foreground/70" data-testid="facebook-account-note">
      {t('marketingMeta.login.accountNote')}
    </p>
  );
}
