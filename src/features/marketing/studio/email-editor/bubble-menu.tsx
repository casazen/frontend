import { useState, type ReactNode } from 'react';
import { PluginKey } from '@tiptap/pm/state';
import { useEditorState, type Editor } from '@tiptap/react';
import { useTranslation } from 'react-i18next';
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  BubbleMenu,
  BubbleMenuItem,
  ChevronDownIcon,
  ExternalLinkIcon,
  ItalicIcon,
  LinkIcon,
  NodeSelectorContent,
  NodeSelectorRoot,
  NodeSelectorTrigger,
  PencilIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UnlinkIcon,
  bubbleMenuTriggers,
  useBubbleMenuContext,
  type NodeType,
} from '@react-email/editor/ui';
import { getSelectionAlignment, setTextAlignment } from '@react-email/editor/utils';
import { LinkForm } from './link-form';

// Code blocks are left out of the menus: the server keeps no code formatting in an e-mail.
const BLOCK_KEYS: Partial<Record<NodeType, string>> = {
  Text: 'text',
  Title: 'h1',
  Subtitle: 'h2',
  Heading: 'h3',
  'Bullet List': 'bulletList',
  'Numbered List': 'numberedList',
  Quote: 'quote',
};

function activeBlockOf(editor: Editor | null): string {
  if (!editor) return 'multiple';
  if (editor.isActive('heading', { level: 1 })) return 'h1';
  if (editor.isActive('heading', { level: 2 })) return 'h2';
  if (editor.isActive('heading', { level: 3 })) return 'h3';
  if (editor.isActive('bulletList')) return 'bulletList';
  if (editor.isActive('orderedList')) return 'numberedList';
  if (editor.isActive('blockquote')) return 'quote';
  return editor.isActive('paragraph') ? 'text' : 'multiple';
}

function BlockSelector({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { editor } = useBubbleMenuContext();
  const active = useEditorState({ editor, selector: ({ editor: current }) => activeBlockOf(current) });
  return (
    <NodeSelectorRoot omit={['Code']} open={open} onOpenChange={onOpenChange}>
      <NodeSelectorTrigger>
        <span className="sr-only">{t('marketingHub.studio.editor.blockType')}: </span>
        <span>{t(`marketingHub.studio.editor.blocks.${active}`)}</span>
        <ChevronDownIcon />
      </NodeSelectorTrigger>
      <NodeSelectorContent>
        {(items, close) =>
          items.map((item) => {
            const Icon = item.icon;
            const key = BLOCK_KEYS[item.name];
            return (
              <button
                key={item.name}
                type="button"
                data-re-node-selector-item=""
                data-active={item.isActive || undefined}
                aria-pressed={item.isActive}
                onClick={() => {
                  item.command();
                  close();
                }}
              >
                <Icon />
                <span>{key ? t(`marketingHub.studio.editor.blocks.${key}`) : item.name}</span>
              </button>
            );
          })
        }
      </NodeSelectorContent>
    </NodeSelectorRoot>
  );
}

interface ToolProps {
  name: string;
  label: string;
  icon: ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
}

function Tool({ name, label, icon, isActive, run }: ToolProps) {
  const { editor } = useBubbleMenuContext();
  const active = useEditorState({ editor, selector: ({ editor: current }) => (current ? isActive(current) : false) });
  return (
    <BubbleMenuItem name={name} aria-label={label} title={label} isActive={active} onCommand={() => run(editor)}>
      {icon}
    </BubbleMenuItem>
  );
}

const toggleMark = (mark: string) => (editor: Editor) => editor.chain().focus().toggleMark(mark).run();
const align = (alignment: string) => (editor: Editor) => setTextAlignment(editor, alignment);
const aligned = (alignment: string) => (editor: Editor) => getSelectionAlignment(editor) === alignment;

export function MarkTools() {
  const { t } = useTranslation();
  const marks = [
    { name: 'bold', icon: <BoldIcon /> },
    { name: 'italic', icon: <ItalicIcon /> },
    { name: 'underline', icon: <UnderlineIcon /> },
    { name: 'strike', icon: <StrikethroughIcon /> },
  ];
  return (
    <BubbleMenu.ItemGroup>
      {marks.map(({ name, icon }) => (
        <Tool
          key={name}
          name={name}
          label={t(`marketingHub.studio.editor.marks.${name}`)}
          icon={icon}
          isActive={(editor) => editor.isActive(name)}
          run={toggleMark(name)}
        />
      ))}
    </BubbleMenu.ItemGroup>
  );
}

export function AlignTools() {
  const { t } = useTranslation();
  const alignments = [
    { name: 'left', icon: <AlignLeftIcon /> },
    { name: 'center', icon: <AlignCenterIcon /> },
    { name: 'right', icon: <AlignRightIcon /> },
  ];
  return (
    <BubbleMenu.ItemGroup>
      {alignments.map(({ name, icon }) => (
        <Tool key={name} name={`align-${name}`} label={t(`marketingHub.studio.editor.align.${name}`)} icon={icon} isActive={aligned(name)} run={align(name)} />
      ))}
    </BubbleMenu.ItemGroup>
  );
}

const textMenuKey = new PluginKey('casazenTextBubbleMenu');
const linkMenuKey = new PluginKey('casazenLinkBubbleMenu');

export function EditorBubbleMenu() {
  const { t } = useTranslation();
  const [blocksOpen, setBlocksOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  return (
    <BubbleMenu.Root
      pluginKey={textMenuKey}
      hideWhenActiveNodes={['button', 'horizontalRule']}
      hideWhenActiveMarks={['link']}
      placement="top"
      onHide={() => {
        setBlocksOpen(false);
        setLinking(false);
      }}
    >
      <TextMenuContent
        linking={linking}
        blocksOpen={blocksOpen}
        onBlocksOpenChange={(open) => {
          setBlocksOpen(open);
          if (open) setLinking(false);
        }}
        onLinking={setLinking}
        addLinkLabel={t('marketingHub.studio.editor.link.add')}
      />
    </BubbleMenu.Root>
  );
}

interface TextMenuContentProps {
  linking: boolean;
  blocksOpen: boolean;
  onBlocksOpenChange: (open: boolean) => void;
  onLinking: (linking: boolean) => void;
  addLinkLabel: string;
}

function TextMenuContent({ linking, blocksOpen, onBlocksOpenChange, onLinking, addLinkLabel }: TextMenuContentProps) {
  const { editor } = useBubbleMenuContext();
  if (linking) return <LinkForm editor={editor} onDone={() => onLinking(false)} />;
  return (
    <>
      <BlockSelector open={blocksOpen} onOpenChange={onBlocksOpenChange} />
      <MarkTools />
      <AlignTools />
      <BubbleMenu.ItemGroup>
        <BubbleMenuItem name="link" aria-label={addLinkLabel} title={addLinkLabel} isActive={false} onCommand={() => onLinking(true)}>
          <LinkIcon />
        </BubbleMenuItem>
      </BubbleMenu.ItemGroup>
    </>
  );
}

export function EditorLinkBubble() {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  return (
    <BubbleMenu.Root pluginKey={linkMenuKey} trigger={bubbleMenuTriggers.nodeWithoutSelection('link')} placement="top" onHide={() => setEditing(false)}>
      <LinkMenuContent editing={editing} onEditing={setEditing} labels={{ edit: t('marketingHub.studio.editor.link.edit'), open: t('marketingHub.studio.editor.link.open'), remove: t('marketingHub.studio.editor.link.remove') }} />
    </BubbleMenu.Root>
  );
}

interface LinkMenuContentProps {
  editing: boolean;
  onEditing: (editing: boolean) => void;
  labels: { edit: string; open: string; remove: string };
}

function LinkMenuContent({ editing, onEditing, labels }: LinkMenuContentProps) {
  const { editor } = useBubbleMenuContext();
  const href = useEditorState({ editor, selector: ({ editor: current }) => (current?.getAttributes('link').href as string | undefined) ?? '' });
  if (editing) return <LinkForm editor={editor} onDone={() => onEditing(false)} />;
  return (
    <BubbleMenu.ItemGroup>
      <BubbleMenuItem name="edit-link" aria-label={labels.edit} title={labels.edit} isActive={false} onCommand={() => onEditing(true)}>
        <PencilIcon />
      </BubbleMenuItem>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={labels.open} title={labels.open} data-re-bubble-menu-item="">
        <ExternalLinkIcon />
      </a>
      <BubbleMenuItem
        name="unlink"
        aria-label={labels.remove}
        title={labels.remove}
        isActive={false}
        onCommand={() => editor.chain().focus().extendMarkRange('link').unsetMark('link').run()}
      >
        <UnlinkIcon />
      </BubbleMenuItem>
    </BubbleMenu.ItemGroup>
  );
}
