import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmAdminActionDialog } from '../components/confirm-admin-action-dialog';
import type { Prospect } from './model';

interface ImportButtonProps {
  supplier: boolean;
  busy: boolean;
  onImport: (rows: Prospect[]) => Promise<void>;
}

export function ImportButton({ supplier, busy, onImport }: ImportButtonProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Prospect[]>();

  async function read(file: File) {
    try {
      const found: unknown = JSON.parse(await file.text());
      if (!Array.isArray(found) || found.length === 0) throw new Error('not a list');
      // One file is for one list: a supplier among the agencies would lose its municipality and its category.
      if (found.some((row: Partial<Prospect> | null) => !!row?.supplier !== supplier)) toast.error(t('staffCrm.import.otherList'));
      else setRows(found as Prospect[]);
    } catch {
      toast.error(t('staffCrm.import.invalid'));
    }
  }

  return (
    <>
      <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <Upload className="size-4" aria-hidden="true" />
        {t('staffCrm.import.open')}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label={t('staffCrm.import.title')}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void read(file);
        }}
      />
      {rows ? (
        <ConfirmAdminActionDialog
          title={t('staffCrm.import.title')}
          description={t('staffCrm.import.text', { count: rows.length, list: t(supplier ? 'staffCrm.suppliers' : 'staffCrm.agencies') })}
          confirmLabel={t('staffCrm.import.confirm', { count: rows.length })}
          isPending={busy}
          onCancel={() => setRows(undefined)}
          onConfirm={() => void onImport(rows).then(() => setRows(undefined))}
        />
      ) : null}
    </>
  );
}
