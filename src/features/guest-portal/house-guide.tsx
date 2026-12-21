import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiConfig } from '@/config/api.config';
import './guide-prose.css';
import { GuideRichContent } from './guide-rich-content';
import { guideSections, type GuideField, type GuideSectionView } from './guide-sections';
import type { HouseGuide } from './house-guide-fields';

export function GuideSectionBody({ section, mediaPath, stepOf }: {
  section: GuideSectionView;
  mediaPath: string;
  stepOf: (step: number, total: number) => string;
}) {
  const { id, label, value, steps, media, blocks } = section;
  const fileUrl = (fileId: string) => `${apiConfig.baseURL.replace(/\/$/, '')}${mediaPath}/${encodeURIComponent(fileId)}`;
  return (
    <>
      {blocks ? <GuideRichContent text={value} blocks={blocks} media={media} label={label} fileUrl={fileUrl} /> : steps.length > 0 ? (
        <ol className="guide-steps grid max-w-prose gap-3 pb-4 ps-8" data-testid={`guide-steps-${id}`}>
          {steps.map((step, index) => (
            <li key={index} className="rounded-xl border bg-card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{stepOf(index + 1, steps.length)}</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{step}</p>
            </li>
          ))}
        </ol>
      ) : value && (
        <p className="guide-text max-w-prose whitespace-pre-wrap break-words pb-4 ps-8">{value}</p>
      )}
      {!blocks && media.map((file) => (
        <figure key={file.id} className="guide-figure mb-4 max-w-prose">
          {file.contentType === 'video/mp4'
            ? <video src={fileUrl(file.id)} controls playsInline preload="none" aria-label={file.name} className="max-h-96 w-full rounded-lg" />
            : <img src={fileUrl(file.id)} alt={file.name} loading="lazy" className="max-h-96 max-w-full rounded-lg object-contain" />}
        </figure>
      ))}
    </>
  );
}

interface HouseGuideSectionsProps {
  guide: HouseGuide | null | undefined;
  mediaPath: string;
  labels?: Partial<Record<GuideField, string>>;
  stepLabel?: (step: number, total: number) => string;
}

export function HouseGuideSections({ guide, mediaPath, labels, stepLabel }: HouseGuideSectionsProps) {
  const { t } = useTranslation();
  const stepOf = stepLabel ?? ((step: number, total: number) => t('guestPortal.guide.stepOf', { step, total }));
  return guideSections(guide, (field) => labels?.[field] ?? t(`guestPortal.guide.${field}`)).map((section) => (
    <details key={section.id} open={section.open} className="group border-t" data-guide-field={section.id}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-md py-3 text-start font-semibold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <section.Icon aria-hidden="true" className="size-5 shrink-0" />
        <span>{section.label}</span>
        <ChevronDown aria-hidden="true" className="ms-auto size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <GuideSectionBody section={section} mediaPath={mediaPath} stepOf={stepOf} />
    </details>
  ));
}
