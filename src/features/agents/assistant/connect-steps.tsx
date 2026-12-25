import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';
import { AgentCard } from '../components/agent-parts';
import { CopyButton, ReadOnlyField } from '../components/copy-field';
import { RadioCards } from '../components/radio-cards';
import { ASSISTANT_NAMES, ASSISTANT_PAGES, ASSISTANTS, assistantGuide, type AssistantName } from './assistant-guides';

const STEPS = ['choose', 'copy', 'signIn'] as const;
const HOW_TO = {
  claude: { copy: ['open', 'add', 'paste'], signIn: ['connect', 'enter', 'use'] },
  chatgpt: { copy: ['open', 'choose', 'paste', 'create'], signIn: ['connect', 'enter', 'use'] },
} as const;

function OutsideLink({ href, children }: { href?: string; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-sm font-semibold text-primary-text underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {children}
      <ExternalLink aria-hidden="true" className="ms-1 inline size-3.5 align-baseline" />
      <span className="sr-only"> {t('agents.assistant.newTab')}</span>
    </a>
  );
}

function HowTo({ assistant, step }: { assistant: AssistantName; step: 'copy' | 'signIn' }) {
  return (
    <ol role="list" className="space-y-3 text-[15px]">
      {HOW_TO[assistant][step].map((key, index) => (
        <li key={key} className="flex items-start gap-3">
          <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-(--stone-100) text-[13px] font-semibold">{index + 1}</span>
          <span className="min-w-0 pt-0.5 wrap-anywhere">
            <Trans i18nKey={`agents.assistant.${step}.${assistant}.${key}`} components={{ strong: <strong className="font-semibold" />, page: <OutsideLink href={ASSISTANT_PAGES[assistant]} /> }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One thing to do at a time: which assistant, the address to paste there, the sign in. */
export function ConnectSteps({ url }: { url: string }) {
  const [assistant, setAssistant] = useState<AssistantName>('claude');
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (next: number) => {
    moved.current = true;
    setStep(next);
  };

  return step < STEPS.length
    ? <Steps url={url} assistant={assistant} onChoose={setAssistant} step={step} onStep={go} heading={heading} />
    : <Finished heading={heading} onAgain={() => go(0)} />;
}

interface StepsProps {
  url: string;
  assistant: AssistantName;
  onChoose: (assistant: AssistantName) => void;
  step: number;
  onStep: (step: number) => void;
  heading: RefObject<HTMLHeadingElement | null>;
}

function Steps({ url, assistant, onChoose, step, onStep, heading }: StepsProps) {
  const { t, i18n } = useTranslation();
  useWizardOpenFlag();
  const current = STEPS[step];
  const name = ASSISTANT_NAMES[assistant];

  return (
    <AgentCard testId="assistant-steps">
      <Stepper
        orientation="line"
        numbersOnPhone="named"
        className="gap-x-5"
        label={t('agents.assistant.steps.label')}
        steps={STEPS.map((id) => ({ id, label: t(`agents.assistant.steps.${id}`) }))}
        current={step}
      />
      <h2 ref={heading} tabIndex={-1} className="mb-4 mt-6 font-sans text-xl font-semibold tracking-normal wrap-anywhere focus:outline-none max-md:mt-5">{t(`agents.assistant.${current}.title`, { name })}</h2>

      {current === 'choose' ? (
        <RadioCards
          paired
          legend={t('agents.assistant.choose.title')}
          options={ASSISTANTS.map((value) => ({ value, title: ASSISTANT_NAMES[value], detail: value === 'chatgpt' ? t('agents.assistant.choose.chatgptPlans') : undefined }))}
          value={assistant}
          onChange={onChoose}
        />
      ) : null}

      {current === 'copy' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2.5 max-md:gap-2">
            <div className="min-w-0 flex-[1_1_16rem]"><ReadOnlyField label={t('agents.assistant.copy.address')} value={url} testId="assistant-address" /></div>
            <CopyButton variant="outline" className="max-md:w-full" value={url} label={t('agents.webhookIn.copyAddress')} />
          </div>
          <HowTo assistant={assistant} step="copy" />
          <p className="text-sm text-(--stone-700)">{t(`agents.assistant.copy.${assistant}.who`)}</p>
          <p className="text-sm text-(--stone-700)">
            <Trans i18nKey="agents.assistant.copy.guide" values={{ name }} components={{ page: <OutsideLink href={assistantGuide(assistant, i18n.language)} /> }} />
          </p>
        </div>
      ) : null}

      {current === 'signIn' ? <HowTo assistant={assistant} step="signIn" /> : null}

      <div className="mt-5 flex flex-wrap gap-2 max-md:[&>*]:flex-1">
        {step > 0 ? <Button type="button" variant="outline" className="min-h-11" onClick={() => onStep(step - 1)}>{t('agents.assistant.back')}</Button> : null}
        <Button type="button" className="min-h-11" onClick={() => onStep(step + 1)} data-testid="assistant-next">{t(`agents.assistant.${current}.next`)}</Button>
      </div>
    </AgentCard>
  );
}

function Finished({ heading, onAgain }: { heading: RefObject<HTMLHeadingElement | null>; onAgain: () => void }) {
  const { t } = useTranslation();
  return (
    <AgentCard testId="assistant-finished">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-success-soft text-success-foreground"><Check className="size-4" /></span>
        <h2 ref={heading} tabIndex={-1} className="min-w-0 font-sans text-[17px] font-semibold tracking-normal focus:outline-none">{t('agents.assistant.finished.title')}</h2>
      </div>
      <p className="mt-3 text-[15px]">{t('agents.assistant.finished.text')}</p>
      <p className="mt-4 text-[13px] font-semibold text-(--stone-700)">{t('agents.assistant.finished.example')}</p>
      <p className="mt-1 text-[15px]">{t('agents.assistant.finished.question')}</p>
      <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={onAgain}>{t('agents.assistant.finished.again')}</Button>
    </AgentCard>
  );
}
