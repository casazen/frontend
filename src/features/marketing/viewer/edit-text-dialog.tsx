import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { campaignsApi } from '@/api/campaigns.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { plainTextOf } from './campaign-text';

const SUBJECT_MAX = 200;

interface EditTextDialogProps {
  campaignId: string | null;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSave: (subject: string, body: string) => void;
}

// A campaign written before the studio has no content behind it: its words are edited here once, then the studio takes over.
export function EditTextDialog({ campaignId, pending, error, onOpenChange, onSave }: EditTextDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={campaignId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:w-[94vw] sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t('marketingViewer.edit.title')}</DialogTitle>
          <DialogDescription>{t('marketingViewer.edit.description')}</DialogDescription>
        </DialogHeader>
        {campaignId ? <EditTextForm campaignId={campaignId} pending={pending} error={error} onCancel={() => onOpenChange(false)} onSave={onSave} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function EditTextForm({ campaignId, pending, error, onCancel, onSave }: { campaignId: string; pending: boolean; error: string | null; onCancel: () => void; onSave: EditTextDialogProps['onSave'] }) {
  const source = useQuery({ queryKey: ['campaigns', campaignId, 'body'], queryFn: () => campaignsApi.getCampaignById(campaignId), refetchOnMount: 'always' });
  if (!source.data) return <Skeleton className="h-64 w-full" />;
  return <EditTextFields initialSubject={source.data.subject} initialBody={plainTextOf(source.data.body)} pending={pending} error={error} onCancel={onCancel} onSave={onSave} />;
}

function EditTextFields({ initialSubject, initialBody, pending, error, onCancel, onSave }: { initialSubject: string; initialBody: string; pending: boolean; error: string | null; onCancel: () => void; onSave: EditTextDialogProps['onSave'] }) {
  const { t } = useTranslation();
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const valid = subject.trim().length > 0 && subject.trim().length <= SUBJECT_MAX && body.trim().length > 0;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onSave(subject.trim(), body.trim());
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="campaign-edit-subject">{t('marketingViewer.edit.subject')}</Label>
        <Input id="campaign-edit-subject" value={subject} maxLength={SUBJECT_MAX} onChange={(event) => setSubject(event.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="campaign-edit-body">{t('marketingViewer.edit.body')}</Label>
        <Textarea id="campaign-edit-body" rows={10} value={body} onChange={(event) => setBody(event.target.value)} />
        <p className="text-xs text-foreground/70">{t('marketingViewer.edit.hint')}</p>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('marketingViewer.actions.cancel')}
        </Button>
        <Button type="submit" loading={pending} disabled={!valid} data-testid="campaign-edit-save">
          {t('marketingViewer.edit.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}
