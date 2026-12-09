import type { TFunction } from 'i18next';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, BedDouble, Building2, CalendarClock, ClipboardList, Clock, CreditCard, HandCoins, Handshake, History, Hourglass, Images, Mail, MessageCircle, Phone, TriangleAlert, Users } from 'lucide-react';
import { IconFact, IconFacts, InfoCard } from '@/components/shared/calm';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/shared/status/status-pill';
import { FACT_LINK } from '@/features/bookings/components/booking-facts';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { propertyPath } from '@/features/properties/properties-paths';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { whatsAppHref } from '@/lib/whatsapp-link';
import type { ServiceRequest, ServiceRequestGroup } from '@/types/service-request';
import { priceText, whenText } from '../long-rent/long-rent-request-model';
import { InterventionGroup } from './intervention-group';
import { noteBlocks, paymentModeKey, phoneHref, placeLabel, priceBasisKey, stayLabel } from './intervention-model';
import { InterventionHistory, InterventionPhotos } from './intervention-parts';

const SECTION = 'border-t border-border pt-3';

function WhenWhereCard({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const when = whenText(request, language, t, true);
  const urgency = request.urgency === 'Normal' ? null : t(`interventions.list.urgency.${request.urgency}`);

  return (
    <InfoCard
      icon={CalendarClock}
      title={t('interventions.card.whenWhere')}
      status={
        urgency ? (
          <StatusPill tone={request.urgency === 'Emergency' ? 'danger' : 'warning'} icon={TriangleAlert} data-testid="intervention-urgency">
            {urgency}
          </StatusPill>
        ) : undefined
      }
      data-testid="intervention-when-card"
    >
      <div className="min-w-0 space-y-1.5">
        <p className="break-words text-lg font-semibold leading-snug" data-testid="intervention-when-day">
          {when.day ?? t('interventions.list.noTime')}
        </p>
        {when.time ? (
          <IconFacts>
            <IconFact icon={Clock} label={t('longRentRequests.detail.when')}>
              {when.time}
            </IconFact>
          </IconFacts>
        ) : null}
      </div>
      <IconFacts className={SECTION}>
        <IconFact icon={Building2} label={t('longRentRequests.detail.property')} className="items-center">
          <Link to={propertyPath(request.propertyId)} className={FACT_LINK} data-testid="intervention-property-link">
            {placeLabel(request, t)}
          </Link>
        </IconFact>
        {request.stay ? (
          <IconFact icon={BedDouble} label={t('interventions.detail.stay')} className="items-center">
            <Link to={`/app/short-rent/bookings/${request.stay.bookingId}`} className={FACT_LINK} data-testid="intervention-stay-link">
              {stayLabel(request.stay, language, t)}
            </Link>
          </IconFact>
        ) : null}
      </IconFacts>
    </InfoCard>
  );
}

function whatsAppMessage(request: ServiceRequest, language: string, t: TFunction): string {
  const title = requestTitle(request, t);
  const place = placeLabel(request, t);
  const day = whenText(request, language, t, true).day;
  return day ? t('interventions.whatsApp.messageWithDay', { title, place, day }) : t('interventions.whatsApp.message', { title, place });
}

function SupplierCard({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const name = request.supplierName?.trim();
  const phone = request.supplierContact?.phone?.trim();
  const email = request.supplierContact?.email?.trim();
  const whatsApp = phone ? whatsAppHref(phone, whatsAppMessage(request, i18n.language, t)) : null;

  return (
    <InfoCard icon={Handshake} title={t('interventions.detail.supplierTitle')} data-testid="intervention-supplier">
      <div className="flex min-w-0 items-center gap-3">
        {name ? <Monogram name={name} className="size-10 rounded-xl" /> : null}
        <p className={cn('min-w-0 break-words text-base font-semibold', !name && 'font-normal text-foreground/70')} data-testid="intervention-supplier-name">
          {name || t('longRentRequests.detail.supplierFallback')}
        </p>
      </div>
      {phone || email ? (
        <IconFacts className={SECTION}>
          {phone ? (
            <IconFact icon={Phone} label={t('interventions.detail.phone')} className="items-center">
              <a href={phoneHref(phone)} className={FACT_LINK} data-testid="intervention-supplier-phone">
                {phone}
              </a>
            </IconFact>
          ) : null}
          {email ? (
            <IconFact icon={Mail} label={t('interventions.detail.email')} className="items-center">
              <a href={`mailto:${email}`} className={FACT_LINK} data-testid="intervention-supplier-email">
                {email}
              </a>
            </IconFact>
          ) : null}
        </IconFacts>
      ) : null}
      {whatsApp ? (
        <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
          <a href={whatsApp} target="_blank" rel="noopener noreferrer" data-testid="intervention-supplier-whatsapp">
            <MessageCircle className="size-4" aria-hidden="true" />
            {t('interventions.whatsApp.open')}
            <span className="sr-only"> {t('interventions.whatsApp.newTab')}</span>
          </a>
        </Button>
      ) : null}
    </InfoCard>
  );
}

function PriceCard({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const price = priceText(request, i18n.language);
  const basisKey = priceBasisKey(request);
  const paymentKey = paymentModeKey(request);
  const PaymentIcon = request.paymentMode === 'Manual' ? HandCoins : CreditCard;

  return (
    <InfoCard icon={Banknote} title={t('longRentRequests.detail.price')} data-testid="intervention-price">
      {price ? (
        <div className="min-w-0">
          <p className="break-words text-3xl font-bold tabular-nums tracking-tight" data-testid="intervention-price-amount">
            {price}
          </p>
          {basisKey ? <p className="text-sm text-foreground/70 first-letter:uppercase">{t(basisKey)}</p> : null}
        </div>
      ) : (
        <p className="flex items-center gap-2 text-base font-medium text-foreground/70" data-testid="intervention-price-tbd">
          <Hourglass aria-hidden="true" className="size-4 shrink-0" />
          {t('longRentRequests.detail.priceTbd')}
        </p>
      )}
      {paymentKey ? (
        <IconFacts className={SECTION}>
          <IconFact icon={PaymentIcon} label={t('longRentRequests.detail.payment')}>
            {t(paymentKey)}
          </IconFact>
        </IconFacts>
      ) : null}
    </InfoCard>
  );
}

function WorkCard({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  const category = request.serviceName?.trim() ? getServiceCategoryLabel(request.category, t) : null;
  const blocks = noteBlocks(request.notes);
  const completion = request.completionNotes?.trim();
  if (!category && blocks.length === 0 && !completion) return null;

  return (
    <InfoCard icon={ClipboardList} title={t('interventions.card.work')} data-testid="intervention-work">
      {category ? (
        <IconFacts>
          <IconFact icon={categoryIcon(request.category)} label={t('longRentRequests.detail.type')}>
            {category}
          </IconFact>
        </IconFacts>
      ) : null}
      {blocks.map((block, index) =>
        block.kind === 'list' ? (
          <ul key={index} role="list" className="list-disc space-y-1 pl-5 text-sm marker:text-foreground/50" data-testid="intervention-notes-list">
            {block.items.map((item, position) => (
              <li key={position} className="break-words pl-1">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p key={index} className="whitespace-pre-line break-words text-sm" data-testid="intervention-notes-text">
            {block.text}
          </p>
        ),
      )}
      {completion ? (
        <div className={cn('space-y-1', SECTION)}>
          <p className="text-xs font-medium text-foreground/70">{t('longRentRequests.detail.supplierNotes')}</p>
          <p className="whitespace-pre-wrap break-words text-sm" data-testid="intervention-completion-notes">
            {completion}
          </p>
        </div>
      ) : null}
    </InfoCard>
  );
}

function GroupCard({ group }: { group: ServiceRequestGroup }) {
  const { t } = useTranslation();
  return (
    <InfoCard icon={Users} title={t('interventions.group.title')} data-testid="intervention-group-section">
      <InterventionGroup group={group} flat />
    </InfoCard>
  );
}

function PhotosCard({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  return (
    <InfoCard icon={Images} title={t('interventions.photos.title')} data-testid="intervention-photos-section">
      <InterventionPhotos request={request} />
    </InfoCard>
  );
}

function HistoryCard({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  return (
    <InfoCard icon={History} title={t('longRentRequests.detail.historyTitle')} data-testid="intervention-history-section">
      <InterventionHistory request={request} />
    </InfoCard>
  );
}

export function InterventionCards({ request }: { request: ServiceRequest }) {
  const hasPhotos = (request.workPhotos ?? []).length > 0;

  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3" data-testid="intervention-cards">
        <WhenWhereCard request={request} />
        <SupplierCard request={request} />
        {request.group ? <GroupCard group={request.group} /> : null}
        <PriceCard request={request} />
        <WorkCard request={request} />
        {hasPhotos ? <PhotosCard request={request} /> : null}
        <HistoryCard request={request} />
      </div>
    </div>
  );
}
