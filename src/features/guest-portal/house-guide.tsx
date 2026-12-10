import { ChevronDown, Clock, DoorOpen, House, KeyRound, LogIn, LogOut, MapPin, Phone, SquareParking, Wifi, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiConfig } from '@/config/api.config';
import './guide-prose.css';
import { GuideRichContent } from './guide-rich-content';
import { guideSteps } from './guide-steps';
import type { guideFields, HouseGuide } from './house-guide-fields';

type GuideField = (typeof guideFields)[number];

const icons: Record<GuideField, LucideIcon> = { arrival: LogIn, checkInHours: Clock, house: House, departure: LogOut, checkOutHours: DoorOpen, parking: SquareParking, contacts: Phone, localTips: MapPin, access: KeyRound, wifi: Wifi };

const GUEST_ORDER: readonly GuideField[] = ['arrival', 'access', 'wifi', 'parking', 'checkInHours', 'house', 'departure', 'checkOutHours', 'contacts', 'localTips'];

const OPEN_FIRST: ReadonlySet<GuideField> = new Set<GuideField>(['arrival', 'access', 'wifi']);

const STEP_FIELDS: ReadonlySet<GuideField> = new Set<GuideField>(['arrival', 'access']);

interface HouseGuideSectionsProps {
  guide: HouseGuide | null | undefined;
  mediaPath: string;
  labels?: Partial<Record<GuideField, string>>;
  stepLabel?: (step: number, total: number) => string;
}

export function HouseGuideSections({ guide, mediaPath, labels, stepLabel }: HouseGuideSectionsProps) {
  const { t } = useTranslation();
  const title = (field: GuideField) => labels?.[field] ?? t(`guestPortal.guide.${field}`);
  const stepOf = stepLabel ?? ((step: number, total: number) => t('guestPortal.guide.stepOf', { step, total }));

  const sections = [
    ...GUEST_ORDER.map((id) => ({
      id, label: title(id), value: guide?.[id], Icon: icons[id], open: OPEN_FIRST.has(id), steps: STEP_FIELDS.has(id),
    })),
    ...(guide?.content?.sections ?? []).map(({ id, title, text }) => ({
      id, label: title, value: text, Icon: House, open: false, steps: false,
    })),
  ];
  return sections.map(({ id, label, value, Icon, open, steps: showSteps }) => {
    const media = guide?.content?.media.filter((item) => item.section === id) ?? [];
    const blocks = guide?.content?.layout?.[id];
    if (!value?.trim() && media.length === 0 && !blocks?.some(block => block.runs.some(run => run.src))) return null;
    const steps = showSteps && value ? guideSteps(value) : [];
    return (
      <details key={id} open={open} className="group border-t" data-guide-field={id}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-md py-3 text-start font-semibold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          <span>{label}</span>
          <ChevronDown aria-hidden="true" className="ms-auto size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        {blocks ? <GuideRichContent text={value ?? ''} blocks={blocks} media={media} label={label}
          fileUrl={fileId => `${apiConfig.baseURL.replace(/\/$/, '')}${mediaPath}/${encodeURIComponent(fileId)}`} /> : steps.length > 0 ? (
          <ol className="grid max-w-prose gap-3 pb-4 ps-8" data-testid={`guide-steps-${id}`}>
            {steps.map((step, index) => (
              <li key={index} className="rounded-xl border bg-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{stepOf(index + 1, steps.length)}</p>
                <p className="mt-1 whitespace-pre-wrap break-words">{step}</p>
              </li>
            ))}
          </ol>
        ) : value && (
          <p className="max-w-prose whitespace-pre-wrap break-words pb-4 ps-8">{value}</p>
        )}
        {!blocks && media.map((file) => {
          const url = `${apiConfig.baseURL.replace(/\/$/, '')}${mediaPath}/${encodeURIComponent(file.id)}`;
          return (
            <figure key={file.id} className="mb-4 max-w-prose">
              {file.contentType === 'video/mp4'
                ? <video src={url} controls playsInline preload="none" aria-label={file.name} className="max-h-96 w-full rounded-lg" />
                : <img src={url} alt={file.name} loading="lazy" className="max-h-96 max-w-full rounded-lg object-contain" />}
            </figure>
          );
        })}
      </details>
    );
  });
}
