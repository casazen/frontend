import { useId, useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, ScanText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apeReadFoundNothing } from '@/lib/ape-documents';
import { useApeAutoRead, useReadApeIdentification, useUpdateApeIdentification } from '@/queries/use-properties';
import { cn } from '@/lib/utils';
import type { PropertyDocumentDto } from '@/types';
import { QUIET_ACTION } from '@/components/shared/overview-card';
import { ApeIdentificationText } from './ape-identification-text';

interface Props {
  propertyId: string;
  document: PropertyDocumentDto;
  /** Open on the two fields (right after an upload, or where a contract waits for them) instead of on the summary. */
  initiallyEditing?: boolean;
  onDone?: () => void;
  cancelLabel?: string;
  required?: boolean;
  autoRead?: boolean;
  look?: 'inline' | 'card';
}

export function ApeIdentificationForm({
  propertyId,
  document,
  initiallyEditing = false,
  onDone,
  cancelLabel,
  required = false,
  autoRead = false,
  look = 'inline',
}: Props) {
  const { t } = useTranslation();
  const update = useUpdateApeIdentification();
  const read = useReadApeIdentification();
  const fieldsId = useId();
  const hasIdentification = !!document.apeCode && !!document.apeEnergyClass;
  const [editing, setEditing] = useState(initiallyEditing);
  const readByItself = useApeAutoRead(propertyId, document, autoRead && !editing);
  const reading = read.isPending || readByItself.isFetching;
  const readHere = read.isSuccess || readByItself.isSuccess;
  const foundNothing = !hasIdentification && (readHere || apeReadFoundNothing(document.id));
  const [code, setCode] = useState(document.apeCode ?? '');
  const [energyClass, setEnergyClass] = useState(document.apeEnergyClass ?? '');
  const [readNote, setReadNote] = useState<'same' | 'different' | 'nothing' | null>(null);

  const startEditing = () => {
    setCode(document.apeCode ?? '');
    setEnergyClass(document.apeEnergyClass ?? '');
    setReadNote(null);
    setEditing(true);
  };

  const readAgain = () => {
    setReadNote(null);
    read.mutate(
      { propertyId, docId: document.id },
      {
        onSuccess: ({ apeReadCode, apeReadEnergyClass }) => {
          if (!hasIdentification) return;
          if (!apeReadCode && !apeReadEnergyClass) {
            setReadNote('nothing');
            return;
          }
          const readCode = apeReadCode ?? document.apeCode ?? '';
          const readClass = apeReadEnergyClass ?? document.apeEnergyClass ?? '';
          if (readCode === document.apeCode && readClass === document.apeEnergyClass) {
            setReadNote('same');
            return;
          }
          setCode(readCode);
          setEnergyClass(readClass);
          setReadNote('different');
          setEditing(true);
        },
      },
    );
  };

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await update.mutateAsync({ propertyId, docId: document.id, data: { code: code.trim(), energyClass: energyClass.trim() } });
      setEditing(false);
      setReadNote(null);
      onDone?.();
    } catch {
      // useUpdateApeIdentification.onError shows the server's reason.
    }
  };

  if (!editing) {
    const card = look === 'card';
    const buttonClass = card ? 'max-md:flex-1' : 'h-auto p-0';
    const correct = (
      <Button type="button" variant={card ? 'ghost' : 'link'} size="sm" className={cn(buttonClass, card && QUIET_ACTION)} disabled={reading} onClick={startEditing}>
        {hasIdentification ? t('property.documents.apeIdentificationCorrect') : t('property.documents.apeIdentificationEdit')}
      </Button>
    );
    return (
      <div className={cn('flex flex-wrap items-center gap-2', card ? 'gap-y-3.5 text-[0.8125rem] max-md:gap-y-2' : 'text-xs')} data-testid={`ape-identification-${document.id}`}>
        {hasIdentification ? (
          <span className={card ? 'w-full' : undefined}>
            {card ? <ApeIdentificationText code={document.apeCode} energyClass={document.apeEnergyClass} /> : t('property.documents.apeIdentification', { code: document.apeCode, energyClass: document.apeEnergyClass })}
          </span>
        ) : reading ? (
          <span role="status" className="inline-flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            {t('property.documents.apeReading')}
          </span>
        ) : (
          <span className={card ? 'w-full' : 'text-amber-700'}>
            {foundNothing ? t('property.documents.apeNotReadable') : t('property.documents.apeIdentificationMissing')}
          </span>
        )}
        {card ? correct : null}
        {(hasIdentification && !card) || (!card && (reading || readHere)) ? null : (
          <Button type="button" variant={card ? 'outline' : 'link'} size="sm" className={buttonClass} disabled={reading} onClick={readAgain}>
            {card ? <ScanText aria-hidden="true" className="size-4" /> : null}
            {t('property.documents.apeReadFromDocument')}
          </Button>
        )}
        {card ? null : correct}
        {readNote === 'same' || readNote === 'nothing' ? (
          <p role="status" className="w-full text-xs text-foreground/70">{t(readNote === 'same' ? 'property.ape.readSame' : 'property.ape.readNothing')}</p>
        ) : null}
      </div>
    );
  }

  const codeId = `${fieldsId}-code`;
  const classId = `${fieldsId}-class`;
  return (
    <div
      role="group"
      aria-labelledby={fieldsId}
      className="mt-2 flex flex-wrap items-end gap-2"
      data-testid={`ape-identification-fields-${document.id}`}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) void handleSubmit(event);
      }}
    >
      <span id={fieldsId} className="sr-only">{t('property.documents.apeIdentificationTitle')}</span>
      {readNote === 'different' ? <p role="status" className="w-full text-[0.8125rem]">{t('property.ape.readDifferent')}</p> : null}
      <div className="space-y-1">
        <Label htmlFor={codeId}>{t('property.documents.apeCode')}</Label>
        <Input id={codeId} required maxLength={100} value={code} onChange={(e) => setCode(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={classId}>{t('property.documents.apeEnergyClass')}</Label>
        <Input
          id={classId}
          required
          maxLength={3}
          className="w-20"
          placeholder="A4"
          value={energyClass}
          onChange={(e) => setEnergyClass(e.target.value)}
        />
      </div>
      <Button type="button" size="sm" disabled={update.isPending || !code.trim() || !energyClass.trim()} onClick={(e) => void handleSubmit(e)}>
        {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t('property.documents.apeIdentificationSave')}
      </Button>
      {required ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setEditing(false);
            setReadNote(null);
            setCode(document.apeCode ?? '');
            setEnergyClass(document.apeEnergyClass ?? '');
            onDone?.();
          }}
          disabled={update.isPending}
        >
          {cancelLabel ?? t('property.documents.apeIdentificationCancel')}
        </Button>
      )}
    </div>
  );
}
