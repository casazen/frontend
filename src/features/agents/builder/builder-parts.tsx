import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { BUILDER_STEPS } from './builder-model';
import { FooterSlot } from './footer-slot';

export function StageFooter({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlot);
  return slot ? createPortal(children, slot) : null;
}

export function BuilderStepper({ current }: { current: number }) {
  const { t } = useTranslation();
  return (
    <ol role="list" aria-label={t('agents.builder.steps.label')} className="flex gap-2 text-[13px]" data-testid="agent-builder-steps">
      {BUILDER_STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className={cn('min-w-0 flex-1 border-t-[3px] pt-2.5 font-medium text-(--stone-600)', index < current ? 'border-(--ametista-300)' : index === current ? 'border-(--ametista-700) font-semibold text-foreground' : 'border-(--stone-200)')}
        >
          {t(`agents.builder.steps.${step}`)}
          {index < current ? <span className="sr-only">{`, ${t('agents.check.yes')}`}</span> : null}
        </li>
      ))}
    </ol>
  );
}

export function YouSaid({ children }: { children: string }) {
  const { t } = useTranslation();
  return (
    <div className="ms-auto w-fit max-w-[88%] rounded-lg bg-(--ink-100) px-3.5 py-2.5 text-[15px] wrap-anywhere">
      <p className="text-[13px] font-semibold text-(--stone-700)">{t('agents.builder.youSaid')}</p>
      <p className="whitespace-pre-line">{children}</p>
    </div>
  );
}

export function BeforeAfter({ before, after, labels }: { before: ReactNode; after: ReactNode; labels?: { before: string; after: string } }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3 max-[22rem]:grid-cols-1">
      <div className="min-w-0 rounded-lg border px-3.5 py-3 text-[15px] wrap-anywhere">
        <p className="mb-1 text-[13px] font-semibold text-(--stone-700)">{labels?.before ?? t('agents.builder.before')}</p>
        {before}
      </div>
      <div className="min-w-0 rounded-lg border border-(--ametista-700) bg-(--ametista-50) px-3.5 py-3 text-[15px] wrap-anywhere">
        <p className="mb-1 text-[13px] font-semibold text-(--stone-700)">{labels?.after ?? t('agents.builder.after')}</p>
        {after}
      </div>
    </div>
  );
}

/** One line of what the flow would have done, with its state said in words too. */
export function OutcomeRow({ icon, tone, state, title, detail }: { icon: ReactNode; tone: string; state: string; title: string; detail?: string | null }) {
  return (
    <li className="flex items-start gap-3 border-b border-(--stone-100) py-3.5 first:pt-0 last:border-b-0">
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-full', tone)}>
        {icon}
        <span className="sr-only">{state}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold wrap-anywhere">{title}</p>
        {detail ? <p className="text-sm text-(--stone-700) wrap-anywhere">{detail}</p> : null}
      </div>
    </li>
  );
}
