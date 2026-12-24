import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { eventLabelKey, MAX_ACTIVITY_TEXT_LENGTH } from '@/lib/routine-model';
import { useMessageTemplates } from '@/queries/use-message-thread';
import type { RoutineEventType } from '@/types';
import { useRoutineActions } from '@/queries/routines';
import { actionTextKey, CUSTOM_ACTIONS, CUSTOM_EVENTS, isTimed, NEW_MESSAGE, type CustomSteps } from './automation-model';
import { Flow } from './automation-parts';
import { MessageText } from './message-text';

export function CustomFlow({ steps, onChange }: { steps: CustomSteps; onChange: (steps: CustomSteps) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const templates = useMessageTemplates(steps.action === 'MessageToGuest');
  const list = Array.isArray(templates.data) ? templates.data : [];
  const catalog = useRoutineActions();
  // What this version of the server cannot run is not offered: such a routine could never be switched on.
  const actions = CUSTOM_ACTIONS.filter((action) => !Array.isArray(catalog.data) || catalog.data.find((item) => item.type === action)?.available !== false);
  const set = (change: Partial<CustomSteps>) => onChange({ ...steps, ...change });

  return (
    <Flow
      when={(
        <div className="space-y-2">
          <Select aria-label={t('automation.custom.event')} value={steps.event} data-testid="automation-event" onChange={(event) => set({ event: event.target.value as RoutineEventType | '' })}>
            <option value="">{t('automation.custom.chooseEvent')}</option>
            {CUSTOM_EVENTS.map((event) => <option key={event} value={event}>{t(eventLabelKey(event))}</option>)}
          </Select>
          {isTimed(steps.event) ? (
            <div className="flex items-center gap-2">
              <Input id={`${id}-days`} type="number" inputMode="numeric" min={0} max={60} className="w-24" value={steps.days} onChange={(event) => set({ days: event.target.value })} data-testid="automation-days" />
              <Label htmlFor={`${id}-days`}>{t('automation.custom.days')}</Label>
            </div>
          ) : steps.event ? (
            <div className="space-y-1">
              <Label htmlFor={`${id}-wait`} className="font-normal">{t('automationMore.custom.wait')}</Label>
              <Input id={`${id}-wait`} type="number" inputMode="numeric" min={1} max={60} className="w-24" value={steps.wait} onChange={(event) => set({ wait: event.target.value })} data-testid="automation-wait" />
            </div>
          ) : null}
        </div>
      )}
      only={(
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${id}-nights`}>{t('automation.custom.minNights')}</Label>
              <Input id={`${id}-nights`} type="number" inputMode="numeric" min={1} max={365} placeholder={t('automation.custom.any')} value={steps.minNights} onChange={(event) => set({ minNights: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${id}-guests`}>{t('automation.custom.minGuests')}</Label>
              <Input id={`${id}-guests`} type="number" inputMode="numeric" min={1} max={365} placeholder={t('automation.custom.any')} value={steps.minGuests} onChange={(event) => set({ minGuests: event.target.value })} />
            </div>
          </div>
          <div className="flex min-h-11 items-center gap-2">
            <Checkbox id={`${id}-direct`} checked={steps.directOnly} onCheckedChange={(checked) => set({ directOnly: checked === true })} />
            <Label htmlFor={`${id}-direct`}>{t('automation.custom.directOnly')}</Label>
          </div>
        </div>
      )}
      does={(
        <div className="space-y-2">
          <Select aria-label={t('automation.custom.action')} value={steps.action} data-testid="automation-action" onChange={(event) => set({ action: event.target.value as CustomSteps['action'] })}>
            <option value="">{t('automation.custom.chooseAction')}</option>
            {actions.map((action) => <option key={action} value={action}>{t(actionTextKey(action))}</option>)}
          </Select>
          {steps.action === 'MessageToGuest' ? (
            <>
              <Select aria-label={t('automation.custom.template')} value={steps.templateId} data-testid="automation-template" onChange={(event) => set({ templateId: event.target.value })}>
                <option value="">{t('automation.custom.chooseTemplate')}</option>
                <option value={NEW_MESSAGE}>{t('automation.custom.newMessage')}</option>
                {list.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </Select>
              {steps.templateId === NEW_MESSAGE ? <MessageText value={steps.body} onChange={(body) => set({ body })} startOpen /> : null}
            </>
          ) : null}
          {steps.action === 'AddTag' ? <Input aria-label={t('automationMore.custom.tag')} maxLength={40} value={steps.tag} onChange={(event) => set({ tag: event.target.value })} data-testid="automation-tag" /> : null}
          {steps.action === 'CreateActivity' ? (
            <Input aria-label={t('automation.custom.task')} maxLength={MAX_ACTIVITY_TEXT_LENGTH} value={steps.task} onChange={(event) => set({ task: event.target.value })} />
          ) : null}
        </div>
      )}
      fail={t('automation.custom.fail')}
    />
  );
}
