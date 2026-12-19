import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAppShell } from '@/components/layout/app-shell-context';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookOpen, ArrowLeft, Globe, Building2, CalendarDays, Apple, Mail, ChevronDown } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { BrandLogo } from '@/components/shared/brand-logo';

interface PlatformGuide {
  brand: string;
  icon: React.ComponentType<{ className?: string }>;
  titleKey: string;
  stepsKey: string;
}

const PLATFORM_GUIDES: PlatformGuide[] = [
  { brand: 'Airbnb', icon: Building2, titleKey: 'supplier.help.airbnbTitle', stepsKey: 'supplier.help.airbnbSteps' },
  { brand: 'Booking.com', icon: Globe, titleKey: 'supplier.help.bookingTitle', stepsKey: 'supplier.help.bookingSteps' },
  { brand: 'Vrbo', icon: Building2, titleKey: 'supplier.help.vrboTitle', stepsKey: 'supplier.help.vrboSteps' },
  { brand: 'Google Calendar', icon: CalendarDays, titleKey: 'supplier.help.googleCalendarTitle', stepsKey: 'supplier.help.googleCalendarSteps' },
  { brand: 'Apple', icon: Apple, titleKey: 'supplier.help.appleCalendarTitle', stepsKey: 'supplier.help.appleCalendarSteps' },
  { brand: 'Outlook', icon: Mail, titleKey: 'supplier.help.outlookTitle', stepsKey: 'supplier.help.outlookSteps' },
];

export function IcalHelpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const inShell = useAppShell() !== null;

  return (
    <div className={inShell ? 'w-full' : 'mx-auto w-full max-w-3xl'} data-testid="ical-help-page">
      <Button
        variant="ghost"
        size="sm"
        className="mb-4 -ml-2 text-muted-foreground"
        onClick={() => navigate('/app/supplier/calendar')}
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {t('supplier.help.backToSync')}
      </Button>

      <ServicePageHeader
        icon={BookOpen}
        title={t('supplier.help.icalPageTitle')}
        description={t('supplier.help.icalPageDescription')}
      />

      <p className="mt-4 mb-6 text-sm text-muted-foreground">
        {t('supplier.help.icalIntro')}
      </p>

      <div className={inShell ? 'grid grid-cols-1 gap-4 xl:grid-cols-2' : 'space-y-4'}>
        {PLATFORM_GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <Card key={guide.titleKey}>
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-base">
                  <BrandLogo
                    brand={guide.brand}
                    variant="tile"
                    fallback={
                      <span className="flex h-12 w-[4.5rem] shrink-0 items-center justify-center rounded-2xl bg-primary-soft">
                        <Icon className="h-5 w-5 text-primary" />
                      </span>
                    }
                  />
                  {t(guide.titleKey)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
                  {(t(guide.stepsKey, { returnObjects: true }) as string[]).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 border-blue-200 bg-blue-50">
        <CardContent className="py-4">
          <p className="text-sm text-blue-800">{t('supplier.help.syncFrequencyNote')}</p>
        </CardContent>
      </Card>
    </div>
  );
}

export const ICAL_HELP_PATH = '/app/supplier/help/ical';

/**
 * The same guide inside Impostazioni › Calendari (board 62): each platform closed until the supplier opens it, and the full page one
 * link away, whose address emails and help still point to.
 */
export function IcalGuideInline() {
  const { t } = useTranslation();
  return (
    <PlainSection title={t('supplier.help.inlineTitle')} data-testid="ical-guide-inline"
      actionLabel={t('supplier.help.openFullPage')} href={ICAL_HELP_PATH} actionTestId="ical-guide-full-page">
      <p className="text-sm text-foreground/70">{t('supplier.help.icalIntro')}</p>
      <ul className="divide-y divide-border rounded-xl border">
        {PLATFORM_GUIDES.map((guide) => (
          <li key={guide.titleKey}>
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                {t(guide.titleKey)}
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <ol className="list-decimal space-y-1.5 px-4 pb-4 pl-9 text-sm text-foreground/80">
                {(t(guide.stepsKey, { returnObjects: true }) as string[]).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
      <p className="text-sm text-foreground/70">{t('supplier.help.syncFrequencyNote')}</p>
    </PlainSection>
  );
}
