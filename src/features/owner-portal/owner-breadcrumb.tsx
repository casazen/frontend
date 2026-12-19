import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';

export function OwnerBreadcrumb({ items }: { items: ReadonlyArray<{ label: string; to?: string }> }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('ownerPortal.layout.breadcrumb')} data-testid="owner-breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {items.map((item, index) => (
          <li key={`${index}-${item.label}`} className="flex min-w-0 items-center gap-1">
            {index > 0 ? <ChevronRight aria-hidden="true" className="size-4 shrink-0" /> : null}
            {item.to ? (
              <Link to={item.to} className="inline-flex min-h-11 items-center break-words font-medium text-foreground underline-offset-4 hover:underline">{item.label}</Link>
            ) : (
              <span aria-current="page" className="break-words">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
