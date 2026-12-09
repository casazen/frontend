import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Placeholder } from '@tiptap/extension-placeholder';
import { EditorProvider, useCurrentEditor } from '@tiptap/react';
import { composeReactEmail } from '@react-email/editor/core';
import { StarterKit } from '@react-email/editor/extensions';
import { EmailTheming } from '@react-email/editor/plugins';
import i18n from '@/i18n/config';
import { bodyOf } from '../email-document';
import { sanitizePastedHtml } from './paste-sanitizer';

export interface EditorChange {
  html: string;
  text: string;
}

function UpdateBridge({ onChange }: { onChange: (change: EditorChange) => void }) {
  const { editor } = useCurrentEditor();
  const latest = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    if (!editor) return;
    // Composing the e-mail is asynchronous: only the answer of the latest change is kept.
    const handler = () => {
      const call = ++latest.current;
      void composeReactEmail({ editor }).then((email) => {
        if (call === latest.current) onChangeRef.current({ html: bodyOf(email.html), text: email.text.trim() });
      });
    };
    editor.on('update', handler);
    return () => {
      editor.off('update', handler);
    };
  }, [editor]);
  return null;
}

interface EmailEditorShellProps {
  initialHtml: string;
  onChange: (change: EditorChange) => void;
  children?: ReactNode;
}

// The library's all-in-one editor mounts English menus that take no labels: the same parts are put together here with the app's words.
// Code and upper case are left out because the server drops them; buttons and columns stay readable but are not offered in the menus.
export function EmailEditorShell({ initialHtml, onChange, children }: EmailEditorShellProps) {
  // Built once: new extensions would rebuild the editor and lose what the host is typing. The placeholder asks for its words when it is
  // drawn, so it follows a change of language all the same.
  const extensions = useMemo(
    () => [
      StarterKit.configure({ CodeBlockPrism: false, Code: false, Uppercase: false }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === 'heading'
            ? i18n.t('marketingHub.studio.editor.headingPlaceholder', { level: node.attrs.level as number })
            : i18n.t('marketingHub.studio.edit.visualPlaceholder'),
        includeChildren: true,
      }),
      EmailTheming.configure({ theme: 'minimal' }),
    ],
    [],
  );
  const editorProps = useMemo(() => ({ transformPastedHTML: sanitizePastedHtml }), []);
  return (
    <EditorProvider extensions={extensions} content={initialHtml} immediatelyRender={false} editorProps={editorProps}>
      <UpdateBridge onChange={onChange} />
      {children}
    </EditorProvider>
  );
}
