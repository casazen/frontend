import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link, type To } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { Button } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/use-page-title';
import { useUiStore } from '@/store/ui-store';
import { MarketplaceNotice } from './marketplace-notice';
import { MARKETPLACE_PATH } from '../lib/marketplace-paths';

export const WIZARD_LINK_CLASS =
  'inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

interface SaveAndExitProps {
  label: string;
  onLeave: () => void;
  testId: string;
}

/** The first button of the bar of a wizard: quiet on a computer, one of the two buttons on a phone. */
export function SaveAndExit({ label, onLeave, testId }: SaveAndExitProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-auto min-h-11 whitespace-normal px-3 py-2 leading-tight max-md:min-h-12 max-md:flex-1 max-md:basis-0 max-md:border max-md:border-(--stone-400) max-md:bg-card"
      onClick={onLeave}
      data-testid={testId}
    >
      {label}
    </Button>
  );
}

interface WizardFrameProps {
  title: string;
  phoneTitle?: string;
  testId: string;
  children: ReactNode;
}

export function WizardFrame({ title, phoneTitle, testId, children }: WizardFrameProps) {
  const { t } = useTranslation();
  const setPhoneTitle = useUiStore((state) => state.setPhoneTitle);
  const onPhone = phoneTitle ?? title;
  usePageTitle(title);
  useEffect(() => {
    setPhoneTitle(onPhone, MARKETPLACE_PATH);
    return () => setPhoneTitle(null);
  }, [onPhone, setPhoneTitle]);

  return (
    <div className="min-w-0 space-y-5 max-md:space-y-3" data-testid={testId}>
      <div className="max-md:sr-only" data-testid="page-header">
        <PageCrumbs items={[{ label: t('marketplace.title'), to: MARKETPLACE_PATH }, { label: title }]} />
        <h1 className="workspace-title mt-1">{title}</h1>
      </div>
      {children}
    </div>
  );
}

interface WizardOutcomeProps {
  title: string;
  children: ReactNode;
  primary: { label: string; to: To };
  secondary: { label: string; to: To };
}

/** How a guided flow of the Marketplace ended: the same card as its steps, with the two ways on in the bar. */
export function WizardOutcome({ title, children, primary, secondary }: WizardOutcomeProps) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  const button = 'max-md:min-h-12 max-md:flex-1 max-md:basis-0';

  return (
    <section aria-labelledby={titleId} className="min-w-0 md:overflow-hidden md:rounded-lg md:border md:bg-card">
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className="wrap-break-word text-xl font-semibold text-(--ink-800) outline-none md:border-b md:border-muted md:px-5 md:py-4">
        {title}
      </h2>
      <div className="space-y-3.5 py-3 md:px-5 md:py-4">{children}</div>
      <div className="flex flex-wrap justify-end gap-2 border-t py-3 md:bg-background md:px-5">
        <Button asChild variant="outline" className={button}>
          <Link to={secondary.to} data-testid="wizard-done-secondary">{secondary.label}</Link>
        </Button>
        <Button asChild className={button}>
          <Link to={primary.to} data-testid="wizard-done-primary">{primary.label}</Link>
        </Button>
      </div>
    </section>
  );
}

/** An address that leads to nothing of the Marketplace. */
export function WizardNotFound() {
  const { t } = useTranslation();
  return (
    <MarketplaceNotice
      tone="neutral"
      icon={Search}
      testId="marketplace-wizard-not-found"
      action={
        <Button asChild variant="outline" size="sm" className="max-md:min-h-11">
          <Link to={MARKETPLACE_PATH}>{t('marketplace.wizardNotFound.back')}</Link>
        </Button>
      }
    >
      {t('marketplace.wizardNotFound.text')}
    </MarketplaceNotice>
  );
}
