import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Check, Clock, Copy, Eye, Pause, Pencil, Tag, Trash2 } from 'lucide-react';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListCardContent, ListMenuEntry, ListRowAction } from '@/components/shared/list-view/list-types';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { SupplierService } from '@/types/supplier-services';
import { ServiceThumb } from './components/service-thumb';
import { formatDuration, formatPrice } from './lib/service-labels';
import { useSupplierPortal } from '../delegation/supplier-portal-context';

const T = 'supplier.services';

export interface ServicesListOptions {
  atLimit: boolean;
  busy: boolean;
  onPublish: (service: SupplierService) => unknown;
  onPause: (service: SupplierService) => unknown;
  onDelete: (service: SupplierService) => void;
}

function missingText(service: SupplierService, t: TFunction): string | null {
  if (service.status !== 'Draft') return null;
  const names = service.missingForPublication.map((field) => t(`${T}.fields.${field === 'priceFromCents' ? 'price' : field === 'durationMinutes' ? 'duration' : field}`));
  return names.length > 0 ? t(`${T}.list.missing`, { fields: names.join(', ') }) : null;
}

export function useServicesList({ atLimit, busy, onPublish, onPause, onDelete }: ServicesListOptions) {
  const { t, i18n } = useTranslation();
  const { paths } = useSupplierPortal();
  const language = i18n.language;

  return useMemo(() => {
    const priceOf = (service: SupplierService) => formatPrice(service, t, language);

    const primaryAction = (service: SupplierService): ListRowAction | null => {
      if (service.status === 'Draft') {
        return { id: 'continue', label: t(`${T}.actions.continue`), icon: Pencil, href: paths.draft(service.id), variant: 'secondary', testId: 'service-continue' };
      }
      if (service.status === 'Paused') {
        return { id: 'reactivate', label: t(`${T}.actions.reactivate`), icon: Check, onSelect: () => void onPublish(service), disabled: busy, variant: 'secondary', testId: 'service-reactivate' };
      }
      return null;
    };

    return defineList<SupplierService>({
      key: 'supplier-services',
      title: t(`${T}.title`),
      rowKey: (service) => service.id,
      rowLabel: (service) => service.name,
      search: { label: t('serviceCatalog.search'), placeholder: t('serviceCatalog.search'),
        text: row => [row.name, row.summary, getServiceCategoryLabel(row.category, t)].join(' ') },
      filters: [{ type: 'select', id: 'category', label: t('serviceCatalog.all'),
        options: rows => [...new Set(rows.map(row => row.category))].map(value => ({ value, label: getServiceCategoryLabel(value, t) })),
        test: (row, value) => row.category === value }],
      columns: [
        {
          id: 'service',
          sort: row => row.name,
          label: t(`${T}.table.service`),
          always: true,
          rowHeader: true,
          render: (service, cell) => {
            const missing = missingText(service, t);
            return (
              <div className="flex min-w-0 items-center gap-3">
                <ServiceThumb service={service} />
                <div className="min-w-0">
                  {cell.open(service.name)}
                  <span className="block break-words text-sm font-normal text-foreground/70">{getServiceCategoryLabel(service.category, t)}</span>
                  {missing ? <span className="block break-words text-sm font-normal text-foreground/70">{missing}</span> : null}
                </div>
              </div>
            );
          },
        },
        {
          id: 'price',
          sort: row => row.priceFromCents,
          label: t(`${T}.table.price`),
          always: true,
          align: 'end',
          render: (service) => <span className="font-medium text-foreground">{priceOf(service)}</span>,
        },
        {
          id: 'duration',
          label: t(`${T}.table.duration`),
          always: true,
          align: 'end',
          render: (service) => formatDuration(service.durationMinutes, t),
        },
        {
          id: 'status',
          label: t(`${T}.table.status`),
          always: true,
          render: (service) => <StatusBadge kind="serviceListing" status={service.status} />,
        },
      ],
      chips: [
        { id: 'all', label: t(`${T}.filters.all`), test: () => true },
        { id: 'active', label: t(`${T}.filters.Active`), test: (service) => service.status === 'Active' },
        { id: 'paused', label: t(`${T}.filters.Paused`), test: (service) => service.status === 'Paused' },
        { id: 'draft', label: t(`${T}.filters.Draft`), test: (service) => service.status === 'Draft' },
      ],
      primaryAction,
      menu: (service): ListMenuEntry[] => {
        const toggle: ListRowAction | null =
          service.status === 'Active'
            ? { id: 'pause', label: t(`${T}.actions.pause`), icon: Pause, onSelect: () => void onPause(service), disabled: busy, testId: 'service-pause' }
            : service.status === 'Draft' && service.publishable
              ? { id: 'publish', label: t(`${T}.actions.publish`), icon: Check, onSelect: () => void onPublish(service), disabled: busy, testId: 'service-publish' }
              : null;
        return [
          { id: 'edit', label: t(`${T}.actions.edit`), icon: Pencil, href: paths.service(service.id), testId: 'service-edit' },
          { id: 'preview', label: t(`${T}.actions.preview`), icon: Eye, href: paths.bookingPreview(service.id), testId: 'service-preview' },
          { id: 'duplicate', label: t(`${T}.actions.duplicate`), icon: Copy, href: atLimit ? undefined : paths.duplicate(service.id), disabled: atLimit, testId: 'service-duplicate' },
          'separator',
          ...(toggle ? [toggle] : []),
          { id: 'delete', label: t(`${T}.actions.delete`), icon: Trash2, danger: true, onSelect: () => onDelete(service), disabled: busy, testId: 'service-delete' },
        ];
      },
      card: (service): ListCardContent => {
        const missing = missingText(service, t);
        return {
          cover: <ServiceCover name={service.name} category={service.category} photo={service.photoUrls[0]} className="mb-3 rounded-lg" />,
          title: <span className="inline-flex min-h-11 items-center">{service.name}</span>,
          sub: getServiceCategoryLabel(service.category, t),
          status: <StatusBadge kind="serviceListing" status={service.status} />,
          meta: [
            { icon: Tag, text: priceOf(service), label: t(`${T}.table.price`) },
            { icon: Clock, text: formatDuration(service.durationMinutes, t), label: t(`${T}.table.duration`) },
          ],
          foot: <div className="space-y-1 text-sm text-foreground/70">
            {service.summary && <p>{service.summary}</p>}
            {service.publiclyListed != null && <p>{t(service.publiclyListed ? 'serviceCatalog.public' : 'serviceCatalog.private')}</p>}
            {missing && <p>{missing}</p>}
          </div>,
        };
      },
      rowHref: (service) => paths.service(service.id),
      cardsUntil: 'always',
      csv: false,
      empty: {
        icon: Tag,
        title: t(`${T}.empty.title`),
        description: t(`${T}.empty.description`),
        action: { label: t(`${T}.actions.add`), href: paths.newService },
      },
      noResults: { title: t(`${T}.filters.emptyTitle`), description: t(`${T}.filters.emptyDescription`) },
      countLabel: (count) => t(`${T}.list.count`, { count }),
    });
  }, [t, language, paths, atLimit, busy, onPublish, onPause, onDelete]);
}
