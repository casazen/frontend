import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Stepper } from '@/components/ui/stepper';
import { useWizardOpenFlag } from '@/store/use-wizard-open-flag';

interface PortalSetupDialogProps {
  title: string;
  description: string;
  cover?: ReactNode;
  steps: string[];
  busy: boolean;
  error?: string;
  finishLabel: string;
  onClose: () => void;
  onFinish: (form: HTMLFormElement) => void;
  children: (step: number) => ReactNode;
}

export function PortalSetupDialog({ title, description, cover, steps, busy, error, finishLabel, onClose, onFinish, children }: PortalSetupDialogProps) {
  useWizardOpenFlag();
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const fields = useRef<HTMLFieldSetElement>(null);
  const last = step === steps.length - 1;

  function move(next: number) {
    setStep(next);
    requestAnimationFrame(() => fields.current?.focus());
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader className="flex-row items-center gap-3 space-y-0 pr-6">
        {cover}
        <div className="min-w-0 space-y-1">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </div>
      </DialogHeader>
      <Stepper current={step} steps={steps.map(label => ({ id: label, label }))} />
      <form className="grid gap-5" onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        if (last) onFinish(event.currentTarget);
        else move(step + 1);
      }}>
        <fieldset ref={fields} tabIndex={-1} aria-label={steps[step]} disabled={busy}
          className="grid min-w-0 gap-4 rounded-lg focus-visible:outline-ring">
          {children(step)}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={() => step ? move(step - 1) : onClose()}>
            {step ? t('portalSetupDialog.back') : t('common.cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={busy}>
            {last ? finishLabel : <>{t('portalSetupDialog.next')}<ArrowRight aria-hidden="true" className="size-4" /></>}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
