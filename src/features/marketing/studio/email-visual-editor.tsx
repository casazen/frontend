import '@react-email/editor/themes/default.css';
import { EditorBubbleMenu, EditorLinkBubble } from './email-editor/bubble-menu';
import { EmailEditorShell, type EditorChange } from './email-editor/editor-shell';
import { EditorSlashMenu } from './email-editor/slash-menu';

export type VisualEditorChange = EditorChange;

interface EmailVisualEditorProps {
  initialHtml: string;
  onChange: (change: VisualEditorChange) => void;
}

export default function EmailVisualEditor({ initialHtml, onChange }: EmailVisualEditorProps) {
  return (
    <div className="email-visual-editor min-h-72 rounded-xl bg-white p-3 text-[#1f2933] ring-1 ring-inset ring-border" data-testid="email-visual-editor">
      <EmailEditorShell initialHtml={initialHtml} onChange={onChange}>
        <EditorBubbleMenu />
        <EditorLinkBubble />
        <EditorSlashMenu />
      </EmailEditorShell>
    </div>
  );
}
