import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { EmailEditor, type EmailEditorRef } from '@react-email/editor';
import '@react-email/editor/themes/default.css';
import { bodyOf } from './email-document';

export interface VisualEditorChange {
  html: string;
  text: string;
}

interface EmailVisualEditorProps {
  initialHtml: string;
  onChange: (change: VisualEditorChange) => void;
}

export default function EmailVisualEditor({ initialHtml, onChange }: EmailVisualEditorProps) {
  const { t } = useTranslation();
  const latest = useRef(0);
  const emit = async (ref: EmailEditorRef) => {
    const call = ++latest.current;
    const email = await ref.getEmail();
    if (call === latest.current) onChange({ html: bodyOf(email.html), text: email.text.trim() });
  };
  return (
    <div className="email-visual-editor min-h-72 rounded-xl bg-white p-3 text-[#1f2933] ring-1 ring-inset ring-border" data-testid="email-visual-editor">
      <EmailEditor content={initialHtml} theme="minimal" placeholder={t('marketingHub.studio.edit.visualPlaceholder')} onUpdate={(ref) => void emit(ref)} />
    </div>
  );
}
