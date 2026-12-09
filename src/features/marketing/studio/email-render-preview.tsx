import { useTranslation } from 'react-i18next';
import type { RenderedEmail } from '@/api/marketing-studio.api';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { emailDocument } from './email-document';

export type PreviewDevice = 'desktop' | 'mobile';

interface EmailRenderPreviewProps {
  rendered: RenderedEmail | undefined;
  senderName: string;
  device: PreviewDevice;
  loading?: boolean;
  stale?: boolean;
}

export function EmailRenderPreview({ rendered, senderName, device, loading, stale }: EmailRenderPreviewProps) {
  const { t } = useTranslation();
  const from = rendered?.fromName || senderName;
  return (
    <figure aria-label={t('marketingHub.studio.preview.emailLabel')} data-testid="email-render-preview" className="m-0 space-y-3">
      <div className="flex items-start gap-3 rounded-xl bg-card p-3 ring-1 ring-inset ring-border" data-testid="email-inbox-row">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-text">
          {(from[0] ?? 'C').toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold" data-testid="email-sender-name">{from}</span>
            <span className="shrink-0 text-xs text-foreground/60">{t('marketingHub.studio.social.now')}</span>
          </span>
          <span className="block truncate text-sm font-medium">{rendered?.subject || t('marketingHub.preview.subjectEmpty')}</span>
          <span className="block truncate text-sm text-foreground/65">{rendered?.preheader || t('marketingHub.studio.preview.noPreheader')}</span>
        </span>
      </div>
      <div className={cn('mx-auto transition-[max-width]', device === 'mobile' ? 'max-w-[390px]' : 'max-w-[720px]')}>
        <div className={cn('overflow-hidden bg-white ring-1 ring-border', device === 'mobile' ? 'rounded-[2rem] border-[10px] border-neutral-900' : 'rounded-xl')}>
          {rendered ? (
            <iframe
              title={t('marketingHub.studio.preview.frameTitle')}
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={emailDocument(rendered.html)}
              className={cn('block w-full border-0 bg-white transition-opacity', device === 'mobile' ? 'h-[640px]' : 'h-[min(70dvh,760px)]', stale && 'opacity-60')}
              data-testid="email-render-frame"
            />
          ) : loading ? (
            <Skeleton className="h-[480px] w-full rounded-none" />
          ) : null}
        </div>
      </div>
      <figcaption className="text-center text-xs text-foreground/65">{t('marketingHub.studio.preview.emailNote')}</figcaption>
    </figure>
  );
}
