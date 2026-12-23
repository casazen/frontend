import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookCheck, MessageSquare, Star, FileWarning, type LucideIcon } from 'lucide-react';
import { actionLabelKey, unavailableActionTypes, type ActionAvailability } from '@/lib/routine-model';
import { routineTrigger } from '@/lib/routine-trigger';
import type { RoutineLibraryTemplate } from '@/types';

interface RoutineLibraryProps {
  suggested?: string | null;
  availability?: ActionAvailability;
  onConfigure: (template: RoutineLibraryTemplate) => void;
  onSetupCleaners?: () => void;
}

interface LibraryEntry {
  template: RoutineLibraryTemplate;
  icon: LucideIcon;
  noteKey?: string;
  setsCleaners?: boolean;
}

function buildTemplates(t: TFunction): LibraryEntry[] {
  return [
    {
      icon: BookCheck,
      noteKey: 'routines.library.cleaningNote',
      setsCleaners: true,
      template: {
        name: t('routines.library.cleaningTitle'),
        agentObjective: t('aiSettings.cleaningGoal'),
        description: t('routines.library.cleaningDescription'),
        eventType: 'CheckinOccurred',
        eventConfig: {},
        actions: [{ type: 'CreateCleaningRequest', config: {} }],
      },
    },
    {
      icon: MessageSquare,
      template: {
        name: t('routines.library.instructionsTitle'),
        agentObjective: t('aiSettings.instructionsGoal'),
        description: t('routines.library.instructionsDescription'),
        eventType: 'BeforeCheckin',
        eventConfig: { days: 2, hours: 0 },
        actions: [{ type: 'MessageToGuest', config: { channel: 'email' } }],
      },
    },
    {
      icon: Star,
      template: {
        name: t('routines.library.reviewTitle'),
        agentObjective: t('aiSettings.reviewGoal'),
        description: t('routines.library.reviewDescription'),
        eventType: 'AfterCheckout',
        eventConfig: { days: 1, hours: 0 },
        actions: [{ type: 'RequestReview', config: {} }],
      },
    },
    {
      icon: FileWarning,
      template: {
        name: t('routines.library.documentReminderTitle'),
        agentObjective: t('aiSettings.documentReminderGoal'),
        description: t('routines.library.documentReminderDescription'),
        eventType: 'BeforeCheckin',
        eventConfig: { days: 3, hours: 0 },
        actions: [{ type: 'MessageToGuest', config: { channel: 'email', onlyMissingDocuments: true } }],
      },
    },
  ];
}

export function RoutineLibrary({ availability, onConfigure, onSetupCleaners, suggested }: RoutineLibraryProps) {
  const { t } = useTranslation();
  const templates = buildTemplates(t).map((entry, index) => ({ ...entry, index }));
  const desired = ['cleaning', 'arrival', 'review', 'documents'].indexOf(suggested ?? '');
  if (desired >= 0) templates.unshift(...templates.splice(desired, 1));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {templates.map(({ template, icon: Icon, noteKey, setsCleaners, index }) => {
          const cannotRun = unavailableActionTypes(availability, template.actions).length > 0;
          const needsTemplate = template.actions.some(action => action.type === 'MessageToGuest' && !action.config?.templateId);
          return (
            <Card key={template.name} className={index === desired ? 'border-primary' : undefined} data-testid={`library-template-${index}`}>
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2 text-primary">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base">{template.name}</CardTitle>
                    <CardDescription className="mt-1">{template.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <dl className="space-y-2 rounded-lg bg-muted/60 p-3 text-sm">
                    <div><dt className="text-xs text-muted-foreground">{t('routines.flow.when')}</dt><dd className="font-medium">{routineTrigger(t, template.eventType, template.eventConfig)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">{t('routines.flow.what')}</dt><dd>{template.actions.map(action => t(actionLabelKey(action.type) ?? 'routines.log.unknownAction')).join(', ')}</dd></div>
                  </dl>

                  {noteKey ? (
                    <p className="text-xs text-muted-foreground" data-testid={`template-note-${index}`}>
                      {t(noteKey)}
                    </p>
                  ) : null}

                  {setsCleaners && onSetupCleaners ? (
                    <Button
                      variant="soft"
                      size="sm"
                      className="w-full"
                      onClick={onSetupCleaners}
                      data-testid={`setup-cleaners-${index}`}
                    >
                      {t('routines.library.setupCleaners')}
                    </Button>
                  ) : null}

                  {(cannotRun || needsTemplate) && <div className="space-y-1" data-testid={`template-unavailable-${index}`}>
                    <Badge variant="outline">{t(cannotRun ? 'routines.action.unavailable' : 'routines.messageTemplate')}</Badge>
                    <p className="text-sm text-muted-foreground">{t(cannotRun ? 'routines.library.unavailableNote' : 'routines.library.needsTemplate')}</p>
                  </div>}
                  <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => onConfigure(template)} data-testid={`configure-template-${index}`}>
                    {t('routines.flow.configure')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
